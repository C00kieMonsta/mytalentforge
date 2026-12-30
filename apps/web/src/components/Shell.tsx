import { useEffect, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Archive, ArrowRight, CreditCard, LayoutGrid, LogOut, Menu, Search, Settings2, Sparkles, X, Zap,
} from "lucide-react";
import { Brand } from "@talentforge/ui";
import type { Workspace } from "@talentforge/types";
import { Link, NavLink, Outlet, useLocation, useSearchParams } from "react-router-dom";
import { homeUrl } from "../config";
import { signOut, useSession } from "../auth/session";
import { api, workspaceKey } from "../services/api";
import { Busy, Modal, Notice } from "./common";
import { IntakeDialog } from "./IntakeDialog";

const workspaceItems = [
  { to: "/", label: "Dashboard", icon: LayoutGrid },
  { to: "/deals", label: "Negotiation Desk", icon: Zap },
  { to: "/brands", label: "Brand Vault", icon: Archive },
];
const settingsItems = [
  { to: "/profile", label: "Creator profile", icon: Settings2 },
  { to: "/billing", label: "Billing", icon: CreditCard },
];
const demoItems = [
  { to: "/demo", label: "Dashboard", icon: LayoutGrid },
  { to: "/demo/deals/solstice-example", label: "Sample analysis", icon: Zap },
];

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "TF";
}

function NavItems({ items, select }: { items: typeof workspaceItems; select: () => void }) {
  return items.map(({ to, label, icon: Icon }) =>
    <NavLink key={to} to={to} end={to === "/" || to === "/demo"} onClick={select}><Icon size={18} />{label}</NavLink>);
}

export function Shell({ workspace, children, demo = false, onLogout }: {
  workspace: Workspace; children: ReactNode; demo?: boolean; onLogout?: () => Promise<void>;
}) {
  const [navOpen, setNavOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [signOutError, setSignOutError] = useState<unknown>();
  const location = useLocation();

  useEffect(() => {
    function keyboard(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen((visible) => !visible);
      }
      if (event.key === "Escape") setNavOpen(false);
    }
    window.addEventListener("keydown", keyboard);
    return () => window.removeEventListener("keydown", keyboard);
  }, []);

  const name = workspace.profile.name;
  const section = demo ? (location.pathname === "/demo" ? "Dashboard" : "Sample analysis")
    : [...workspaceItems, ...settingsItems].find((item) => item.to !== "/" && location.pathname.startsWith(item.to))?.label ?? "Dashboard";
  const matches = query.trim().toLowerCase();
  const matchingDeals = workspace.deals.filter((deal) => (deal.brandName ?? "Unnamed brand").toLowerCase().includes(matches)).slice(0, 5);
  const matchingBrands = demo ? [] : workspace.brands.filter((brand) => brand.name.toLowerCase().includes(matches)).slice(0, 4);

  async function logout() {
    try {
      await onLogout?.();
    } catch (error) {
      setSignOutError(error);
    }
  }

  return <div className="workspace-layout">
    <aside id="workspace-nav" className={`sidebar ${navOpen ? "nav-open" : ""}`}>
      <Brand href={homeUrl} />
      <nav className="sidebar-nav" aria-label="Workspace navigation">
        <p>{demo ? "Demo workspace" : "Workspace"}</p>
        <NavItems items={demo ? demoItems : workspaceItems} select={() => setNavOpen(false)} />
        {!demo && <div className="sidebar-settings"><p>Settings</p><NavItems items={settingsItems} select={() => setNavOpen(false)} /></div>}
      </nav>
      <div className="sidebar-bottom">
        {demo || workspace.billing.plan === "free" ? <div className="sidebar-plan">
          <span className="plan-icon"><Sparkles size={16} /></span>
          <strong>{demo ? "Make it your workspace" : "TalentForge Lite"}</strong>
          <p>{demo ? "Analyze your own offer with a free account." : "Get more analyses and both reply drafts."}</p>
          <Link to={demo ? "/sign-up" : "/billing"}>{demo ? "Create an account" : "View plan"} <ArrowRight size={14} /></Link>
        </div> : null}
        {signOutError && <Notice error={signOutError} />}
        <div className="account-row">
          <span className="avatar">{initials(name)}</span>
          <div><strong>{name}</strong><small>{demo ? "Sample account" : "Creator workspace"}</small></div>
          {!demo && <button className="icon-button" type="button" onClick={() => void logout()} aria-label="Sign out" title="Sign out"><LogOut size={17} /></button>}
        </div>
      </div>
    </aside>
    <div className="workspace-content">
      <header className="app-header">
        <div className="app-crumb">
          <button className="icon-button mobile-menu" type="button" aria-controls="workspace-nav" aria-expanded={navOpen}
            aria-label={navOpen ? "Close navigation" : "Open navigation"} onClick={() => setNavOpen(!navOpen)}>{navOpen ? <X size={21} /> : <Menu size={21} />}</button>
          <span>{demo ? "Demo" : "Workspace"}</span><span aria-hidden="true">/</span><strong>{section}</strong>
        </div>
        <button className="search-trigger" type="button" onClick={() => setSearchOpen(true)} aria-label="Search deals and brands">
          <Search size={17} /><span>Search deals and brands</span><kbd>⌘ K</kbd>
        </button>
      </header>
      <main className="workspace-main">{children}</main>
    </div>

    <Modal open={searchOpen} onOpenChange={(open) => { setSearchOpen(open); if (!open) setQuery(""); }}
      title="Search workspace" description="Find a saved deal or brand by name." className="search-modal">
      <label className="search-field"><Search size={19} /><input autoFocus aria-label="Search workspace" placeholder="Search deals and brands…" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      <div className="search-results">
        {!matchingDeals.length && !matchingBrands.length ? <p>{matches ? "No matches found." : "No saved deals or brands yet."}</p> : null}
        {matchingDeals.map((deal) => <Link key={deal.id} to={`${demo ? "/demo" : ""}/deals/${deal.id}`} onClick={() => { setSearchOpen(false); setQuery(""); }}><Zap size={16} /> {deal.brandName || "Unnamed brand"} <small>Deal</small></Link>)}
        {matchingBrands.map((brand) => <Link key={brand.id} to={`/brands/${brand.id}`} onClick={() => { setSearchOpen(false); setQuery(""); }}><Archive size={16} /> {brand.name} <small>Brand</small></Link>)}
      </div>
    </Modal>
  </div>;
}

export function WorkspaceFrame() {
  const session = useSession();
  const cache = useQueryClient();
  const [params, setParams] = useSearchParams();
  const result = useQuery({
    queryKey: workspaceKey(session?.uid ?? ""),
    queryFn: ({ signal }) => api(session!).workspace(signal),
    enabled: Boolean(session),
  });
  if (!session || result.isLoading) return <Busy />;
  if (!result.data) return <div className="load-error">
    <Brand href={homeUrl} /><Notice error={result.error ?? new Error("Could not load your workspace.")} />
    <button className="button" onClick={() => void result.refetch()}>Try again</button>
    <Link className="button secondary" to="/demo">Explore the demo</Link>
  </div>;
  const workspace = result.data;
  return <Shell workspace={workspace} onLogout={async () => {
    sessionStorage.removeItem(`talentforge/intake/${session.uid}`);
    await signOut();
    cache.clear();
  }}>
    <Outlet context={{ workspace, session }} />
    <IntakeDialog key={session.uid} open={params.get("analyze") === "1"} session={session} billing={workspace.billing}
      onOpenChange={(value) => {
        const updated = new URLSearchParams(params);
        if (value) updated.set("analyze", "1"); else updated.delete("analyze");
        setParams(updated, { replace: true });
      }} />
  </Shell>;
}
