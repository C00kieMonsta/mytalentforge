import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Archive, ArrowRight, NotebookPen, Search } from "lucide-react";
import { money } from "@talentforge/domain";
import type { Brand, Workspace } from "@talentforge/types";
import { Link, useParams } from "react-router-dom";
import { api, workspaceKey } from "../services/api";
import { AnalyzeLink, BackLink, EmptyState, Notice, PageTitle, shortDate, StatusPill, useWorkspace } from "../components/common";

export function BrandVault() {
  const { workspace } = useWorkspace();
  const [filter, setFilter] = useState("");
  const names = workspace.brands.filter((brand) => brand.name.toLowerCase().includes(filter.trim().toLowerCase()));
  return <>
    <PageTitle title="Brand Vault" description="Keep deal history and contact notes together." />
    {workspace.brands.length ? <>
      <label className="search-field brand-filter"><Search size={17} /><input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Find a brand" aria-label="Find a brand" /></label>
      {names.length ? <div className="brand-grid">{names.map((brand) => {
        const deals = workspace.deals.filter((deal) => deal.brandId === brand.id);
        const lastOffer = deals.find((deal) => deal.offer !== null)?.offer;
        return <Link key={brand.id} className="panel brand-card" to={`/brands/${brand.id}`}>
          <div className="brand-card-top"><span className="brand-avatar">{brand.name[0]}</span><ArrowRight size={17} /></div>
          <h2>{brand.name}</h2><p>{deals.length} {deals.length === 1 ? "deal" : "deals"}{lastOffer && ` · Last offer ${money(lastOffer.amountCents, lastOffer.currency)}`}</p>
          {brand.notes && <span className="pill neutral"><NotebookPen size={13} /> Notes saved</span>}
        </Link>;
      })}</div> : <section className="panel"><EmptyState icon={<Search size={23} />} title="No brands match" description="Try another brand name." /></section>}
    </> : <section className="panel"><EmptyState icon={<Archive size={23} />} title="No brands yet"
      description="TalentForge adds a brand here when it finds the name in an offer you analyze."><AnalyzeLink className="button secondary" /></EmptyState></section>}
  </>;
}

function NotesForm({ brand }: { brand: Brand }) {
  const [notes, setNotes] = useState(brand.notes);
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<unknown>();
  const cache = useQueryClient();
  const { session } = useWorkspace();

  async function save(event: FormEvent) {
    event.preventDefault();
    setError(undefined);
    setSaved(false);
    setPending(true);
    try {
      const updated = await api(session).notes(brand.id, notes);
      cache.setQueryData<Workspace>(workspaceKey(session.uid), (workspace) => workspace && ({
        ...workspace, brands: workspace.brands.map((item) => item.id === updated.id ? updated : item),
      }));
      setNotes(updated.notes);
      setSaved(true);
    } catch (failure) {
      setError(failure);
    } finally {
      setPending(false);
    }
  }

  return <section className="panel detail-panel">
    <div className="panel-title"><div className="heading-with-icon"><span className="metric-icon violet"><NotebookPen size={19} /></span><div><h2>Private brand notes</h2><p>Keep track of contacts and past conversations.</p></div></div></div>
    <form className="form-stack" onSubmit={(event) => void save(event)}>
      <label>Notes<textarea value={notes} onChange={(event) => { setNotes(event.target.value); setSaved(false); }}
        maxLength={3_000} rows={7} placeholder="Contact name, email, or terms to remember…" disabled={pending} /></label>
      {error != null && <Notice error={error} />}{saved && <Notice>Notes saved.</Notice>}
      <button className="button" disabled={pending || notes.trim() === brand.notes}>{pending ? "Saving…" : "Save notes"}</button>
    </form>
  </section>;
}

export function BrandDetails() {
  const { id } = useParams();
  const { workspace } = useWorkspace();
  const brand = workspace.brands.find((item) => item.id === id);
  if (!brand) return <><BackLink to="/brands">Brand Vault</BackLink><Notice error={new Error("Brand not found.")} /></>;
  const deals = workspace.deals.filter((deal) => deal.brandId === id);
  return <>
    <BackLink to="/brands">Brand Vault</BackLink>
    <PageTitle title={brand.name} description={`${deals.length} ${deals.length === 1 ? "deal" : "deals"} in your workspace`} />
    <div className="detail-grid"><NotesForm brand={brand} key={brand.id} />
      <section className="panel recent-panel"><div className="panel-title"><h2>Deal history</h2></div>
        <div className="recent-list">{deals.map((deal) => <Link className="recent-row" key={deal.id} to={`/deals/${deal.id}`}>
          <span className="recent-name"><strong>{deal.agreedCents !== null ? money(deal.agreedCents) : deal.offer ? money(deal.offer.amountCents, deal.offer.currency) : "No offer"}</strong>
            <small>{deal.channel} · {shortDate(deal.createdAt)}</small></span><StatusPill status={deal.status} /><ArrowRight size={16} /></Link>)}</div>
      </section>
    </div>
  </>;
}
