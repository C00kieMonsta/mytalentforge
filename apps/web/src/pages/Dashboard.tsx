import {
  ArrowRight, Archive, BadgeDollarSign, ChartNoAxesCombined, CircleCheckBig, Sparkles, TrendingUp, Zap,
} from "lucide-react";
import { dealMetrics, money } from "@talentforge/domain";
import type { Workspace } from "@talentforge/types";
import { Link } from "react-router-dom";
import { AnalyzeLink, EmptyState, PageTitle, shortDate, StatusPill, useWorkspace } from "../components/common";

export function DashboardView({ workspace, demo = false }: { workspace: Workspace; demo?: boolean }) {
  const metrics = dealMetrics(workspace.deals);
  const firstName = workspace.profile.name.split(/\s/)[0];
  const cards = [
    { label: "Potential lift", value: money(metrics.potentialLift), helper: "Across open offers in USD", icon: TrendingUp, color: "violet" },
    { label: "Booked value", value: money(metrics.booked), helper: "Agreed on won deals", icon: BadgeDollarSign, color: "green" },
    { label: "Realized lift", value: money(metrics.realizedLift), helper: "Compared with original USD offers", icon: Sparkles, color: "blue" },
    { label: "Deals analyzed", value: String(metrics.analyzed), helper: `${metrics.active} active in your pipeline`, icon: ChartNoAxesCombined, color: "amber" },
  ];
  const sampleLink = "/demo/deals/solstice-example";
  const won = workspace.deals.filter((deal) => deal.status === "won").length;
  const passed = workspace.deals.filter((deal) => deal.status === "passed").length;

  return <>
    {demo && <div className="demo-banner"><Sparkles size={16} /><span>You’re viewing a sample workspace.</span><Link to="/sign-up">Create an account <ArrowRight size={14} /></Link></div>}
    <PageTitle title={firstName === "Creator" ? "Welcome to TalentForge." : `Welcome back, ${firstName}.`}
      description="See how your brand deals are doing and what needs your attention.">
      {demo ? <Link className="button" to={sampleLink}><Zap size={18} /> View sample analysis</Link> : <AnalyzeLink />}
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
          {!demo && <Link className="inline-link" to="/deals">View all <ArrowRight size={15} /></Link>}</div>
        {!workspace.deals.length ? <EmptyState icon={<Archive size={23} />} title="Your first deal starts here"
          description="Paste a real brand message or use the sample offer to see what TalentForge finds."><AnalyzeLink className="button secondary">Analyze an offer</AnalyzeLink></EmptyState> :
          <div className="recent-list">{workspace.deals.slice(0, 5).map((deal) =>
            <Link key={deal.id} to={`${demo ? "/demo" : ""}/deals/${deal.id}`} className="recent-row">
              <span className="brand-avatar">{deal.brandName?.[0] ?? "?"}</span>
              <span className="recent-name"><strong>{deal.brandName ?? "Unnamed brand"}</strong><small>{deal.channel} · {shortDate(deal.createdAt)}</small></span>
              <StatusPill status={deal.status} /><ArrowRight size={16} className="row-arrow" />
            </Link>)}</div>}
      </section>

      <section className="panel next-panel">
        <div className="panel-decoration" aria-hidden="true" />
        <span className="next-icon"><Zap size={24} /></span>
        <h2>Work your next deal</h2>
        <p>Find the deliverables, compare the offer with your rate, and go into the reply with a number in mind.</p>
        {demo ? <Link className="button" to={sampleLink}>Open the sample deal <ArrowRight size={17} /></Link> : <AnalyzeLink />}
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

export function Dashboard() {
  return <DashboardView workspace={useWorkspace().workspace} />;
}
