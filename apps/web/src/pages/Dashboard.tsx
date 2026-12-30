import {
  ArrowRight, Archive, BadgeDollarSign, ChartNoAxesCombined, CircleCheckBig, Sparkles, TrendingUp, Zap,
} from "lucide-react";
import { dealMetrics, money } from "@talentforge/domain";
import { Link } from "react-router-dom";
import { AnalyzeLink, EmptyState, PageTitle, shortDate, StatusPill, useWorkspace } from "../components/common";

export function Dashboard() {
  const { workspace } = useWorkspace();
  const metrics = dealMetrics(workspace.deals);
  const firstName = workspace.profile.name.split(/\s/)[0];
  const setupRate = workspace.profile.followers === 0 && workspace.profile.floorCents === 0;
  const cards = [
    { label: "Potential lift", value: money(metrics.potentialLift), helper: "Across open offers in USD", icon: TrendingUp, color: "violet" },
    { label: "Booked value", value: money(metrics.booked), helper: "Agreed on won deals", icon: BadgeDollarSign, color: "green" },
    { label: "Realized lift", value: money(metrics.realizedLift), helper: "Compared with original USD offers", icon: Sparkles, color: "blue" },
    { label: "Deals analyzed", value: String(metrics.analyzed), helper: `${metrics.active} active in your pipeline`, icon: ChartNoAxesCombined, color: "amber" },
  ];
  const won = workspace.deals.filter((deal) => deal.status === "won").length;
  const passed = workspace.deals.filter((deal) => deal.status === "passed").length;

  return <>
    <PageTitle title={firstName === "Creator" ? "Welcome to TalentForge." : `Welcome back, ${firstName}.`}
      description="See how your brand deals are doing and what needs your attention.">
      <AnalyzeLink />
    </PageTitle>

    <div className="metric-grid">
      {cards.map(({ label, value, helper, icon: Icon, color }) =>
        <article className="metric-card" key={label}>
          <div className="metric-top"><h2>{label}</h2><span className={`metric-icon ${color}`}><Icon size={19} /></span></div>
          <strong>{value}</strong><p>{helper}</p>
        </article>)}
    </div>

    <div className="dashboard-columns">
      <section className="panel recent-panel">
        <div className="panel-title"><div><h2>Recent deals</h2><p>Offers you’ve added to your desk.</p></div>
          <Link className="inline-link" to="/deals">View all <ArrowRight size={15} /></Link></div>
        {!workspace.deals.length ? <EmptyState icon={<Archive size={23} />} title="Your first deal starts here"
          description="Paste a brand email or DM to review its budget, deliverables, and terms."><AnalyzeLink className="button secondary">Analyze an offer</AnalyzeLink></EmptyState> :
          <div className="recent-list">{workspace.deals.slice(0, 5).map((deal) =>
            <Link key={deal.id} to={`/deals/${deal.id}`} className="recent-row">
              <span className="brand-avatar">{deal.brandName?.[0] ?? "?"}</span>
              <span className="recent-name"><strong>{deal.brandName ?? "Unnamed brand"}</strong><small>{deal.channel} · {shortDate(deal.createdAt)}</small></span>
              <StatusPill status={deal.status} /><ArrowRight size={16} className="row-arrow" />
            </Link>)}</div>}
      </section>

      <section className="panel next-panel">
        <div className="panel-decoration" aria-hidden="true" />
        <span className="next-icon"><Zap size={24} /></span>
        <h2>{setupRate ? "Set your starting rate" : "Work your next deal"}</h2>
        <p>{setupRate ? "Add your audience size, engagement, and rate floor to personalize future offer estimates."
          : "Find the deliverables, compare the offer with your rate, and go into the reply with a number in mind."}</p>
        {setupRate ? <Link className="button" to="/profile">Set creator rates <ArrowRight size={17} /></Link> : <AnalyzeLink />}
      </section>
    </div>

    <section className="panel pipeline-panel">
      <div className="panel-title"><div><h2>Your pipeline</h2><p>Track deals from first offer to booked work.</p></div><CircleCheckBig size={20} className="pipeline-icon" /></div>
      <div className="pipeline-stats">
        <div><span className="pipeline-dot active-dot" /> Active <strong>{metrics.active}</strong></div>
        <div><span className="pipeline-dot won-dot" /> Won <strong>{won}</strong></div>
        <div><span className="pipeline-dot passed-dot" /> Passed <strong>{passed}</strong></div>
      </div>
    </section>
  </>;
}
