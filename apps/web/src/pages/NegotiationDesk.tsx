import { useState } from "react";
import { ArrowRight, ClipboardList, Search } from "lucide-react";
import { Link } from "react-router-dom";
import { fairness, money, statusLabels } from "@talentforge/domain";
import type { DealStatus } from "@talentforge/types";
import { statuses } from "@talentforge/types/constants";
import { AnalyzeLink, EmptyState, PageTitle, shortDate, StatusPill, useWorkspace } from "../components/common";

export function NegotiationDesk() {
  const { workspace } = useWorkspace();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<DealStatus | "all">("all");
  const deals = workspace.deals.filter((item) =>
    (status === "all" || item.status === status) &&
    (item.brandName ?? "Unnamed brand").toLowerCase().includes(search.trim().toLowerCase()));
  return <>
    <PageTitle title="Negotiation Desk" description="Review brand offers and track your replies."><AnalyzeLink /></PageTitle>
    <section className="panel table-panel">
      <div className="table-controls">
        <label className="search-field"><Search size={17} /><input placeholder="Find a deal by brand" aria-label="Find a deal by brand" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
        <label className="filter-field"><span className="sr-only">Filter by status</span><select value={status} onChange={(event) => setStatus(event.target.value as DealStatus | "all")}>
          <option value="all">All statuses</option>{statuses.map((item) => <option key={item} value={item}>{statusLabels[item]}</option>)}
        </select></label>
      </div>
      {deals.length ? <div className="data-table">
        <div className="deal-grid table-head"><span>Brand</span><span>Offer</span><span>Assessment</span><span>Status</span><span /></div>
        {deals.map((deal) => {
          const result = fairness(deal);
          return <Link key={deal.id} className="deal-grid table-row" to={`/deals/${deal.id}`}>
            <span className="table-brand"><span className="brand-avatar">{deal.brandName?.[0] ?? "?"}</span><span><strong>{deal.brandName ?? "Unnamed brand"}</strong><small>{deal.channel} · {shortDate(deal.createdAt)}</small></span></span>
            <span className="deal-offer">{deal.offer ? money(deal.offer.amountCents, deal.offer.currency) : "No offer"}</span>
            <span className={`pill ${result.tone}`}>{result.label}</span><StatusPill status={deal.status} /><ArrowRight size={16} className="row-arrow" />
          </Link>;
        })}
      </div> : <EmptyState icon={<ClipboardList size={23} />} title={workspace.deals.length ? "No deals match" : "No deals yet"}
        description={workspace.deals.length ? "Try a different brand name or status." : "Paste a brand email or DM to start your first analysis."}>
        {!workspace.deals.length && <AnalyzeLink className="button secondary" />}
      </EmptyState>}
    </section>
  </>;
}
