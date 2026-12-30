import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Clipboard, FileText, LockKeyhole, Plus, ScanLine, ShieldAlert, Sparkles, TrendingUp } from "lucide-react";
import { askFor, draftReply, fairness, money, statusLabels } from "@talentforge/domain";
import { riskLabels, statuses, type Deal, type DealStatus, type DraftKind } from "@talentforge/types";
import { FairnessMeter } from "@talentforge/ui";
import { Link, useParams } from "react-router-dom";
import { api, dealKey, workspaceKey } from "../services/api";
import { BackLink, Busy, Notice, PageTitle, shortDate, StatusPill, useWorkspace } from "../components/common";

export function DealInsights({ deal }: { deal: Deal }) {
  const result = fairness(deal);
  const gap = deal.offer?.currency === "USD" ? deal.estimateCents - deal.offer.amountCents : null;
  return <div className="insight-stack">
    <section className="panel detail-panel estimate-panel">
      <div className="panel-title"><div className="heading-with-icon"><span className="metric-icon violet"><ScanLine size={20} /></span><div><h2>Offer comparison</h2><p>Based on your profile and the requested work.</p></div></div><span className={`pill ${result.tone}`}>{result.label}</span></div>
      <div className="value-tiles">
        <div><span>Brand offer</span><strong>{deal.offer ? money(deal.offer.amountCents, deal.offer.currency) : "No offer"}</strong></div>
        <div><span>Estimated value</span><strong>{money(deal.estimateCents)}</strong></div>
      </div>
      {result.ratio === null ? <p className="estimate-note">{deal.offer ? "The estimate is in USD. Confirm the currency before comparing rates." : "Ask the brand for its budget to compare the offer."}</p> :
        <FairnessMeter ratio={result.ratio} label={result.label} />}
      {gap !== null && gap > 0 && <div className="lift-line"><TrendingUp size={18} /><strong>{money(gap)} below estimate</strong><span>Potential lift</span></div>}
    </section>
    <section className="panel detail-panel">
      <div className="panel-title"><div className="heading-with-icon"><span className="metric-icon green"><FileText size={20} /></span><h2>Requested deliverables</h2></div></div>
      {deal.deliverables.length ? <ul className="deliverables-list">{deal.deliverables.map((item, index) => <li key={index}><span>{item.label}</span><strong>×{item.quantity}</strong></li>)}</ul> : <p className="estimate-note">Confirm the scope with the brand before quoting a rate.</p>}
    </section>
    <section className="panel detail-panel">
      <div className="panel-title"><div className="heading-with-icon"><span className="metric-icon amber"><ShieldAlert size={20} /></span><h2>Terms to review</h2></div></div>
      {deal.risks.length ? <ul className="risks-list">{deal.risks.map((risk, index) => <li key={index}><strong>{riskLabels[risk.kind]}</strong><p>{risk.detail}</p></li>)}</ul> : <p className="estimate-note">No terms were flagged in the message. Confirm the scope, timing, and usage with the brand.</p>}
    </section>
    <details className="panel original-message"><summary><FileText size={17} /> Original message</summary><p>{deal.originalText}</p></details>
  </div>;
}

export function DraftPreview({ deal, load, unlocked, demo = false }: {
  deal: Deal;
  load: (kind: DraftKind, signal?: AbortSignal) => Promise<{ text: string }>;
  unlocked: boolean;
  demo?: boolean;
}) {
  const [kind, setKind] = useState<DraftKind>("standard");
  const [copied, setCopied] = useState<DraftKind>();
  const [copyError, setCopyError] = useState<Error>();
  const query = useQuery({ queryKey: ["draft", demo ? "demo" : "creator", deal.id, kind], queryFn: ({ signal }) => load(kind, signal), enabled: unlocked });
  async function copy() {
    if (!query.data) return;
    try {
      await navigator.clipboard.writeText(query.data.text);
      setCopied(kind);
      setCopyError(undefined);
    } catch {
      setCopyError(new Error("Could not copy. Select the draft text and copy it manually."));
    }
  }

  return <section className="panel detail-panel draft-panel">
    <div className="panel-title"><div className="heading-with-icon"><span className="metric-icon violet"><Sparkles size={20} /></span><div><h2>Counteroffer drafts</h2><p>Review and copy a reply to send yourself.</p></div></div></div>
    {unlocked ? <>
      <div className="segmented" aria-label="Draft type">
        {(["standard", "upsell"] as const).map((option) => <button key={option} type="button" aria-pressed={kind === option}
          onClick={() => { setKind(option); setCopied(undefined); setCopyError(undefined); }}>{option === "standard" ? "Standard" : "Upsell"}</button>)}
      </div>
      {query.isLoading && <Busy label="Preparing draft…" />}
      {query.error && <><Notice error={query.error} /><button className="button secondary" onClick={() => void query.refetch()}>Retry draft</button></>}
      {query.data && <><textarea className="draft-text" aria-label={`${kind} reply draft`} value={query.data.text} readOnly rows={11} />
        {copyError && <Notice error={copyError} />}
        <button className="button" type="button" onClick={() => void copy()}><Clipboard size={16} />{copied === kind ? "Copied" : "Copy draft"}</button>
        {copied === kind && <span className="sr-only" role="status">Draft copied.</span>}</>}
    </> : <>
      <div className="locked-draft"><LockKeyhole size={21} /><div><strong>Unlock Standard and Upsell replies</strong>
        <p>{deal.offer?.currency !== undefined && deal.offer.currency !== "USD" ? "A draft can help you confirm the scope and currency." : `Suggested starting ask of ${money(askFor(deal))} for this deal.`}</p></div></div>
      <Link to="/billing" className="button">View Lite</Link>
    </>}
  </section>;
}

function Outcome({ deal }: { deal: Deal }) {
  const { session } = useWorkspace();
  const client = useQueryClient();
  const [status, setStatus] = useState<DealStatus>(deal.status);
  const [amount, setAmount] = useState(deal.agreedCents === null ? "" : String(deal.agreedCents / 100));
  const [error, setError] = useState<unknown>();
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);

  async function save(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setSaved(false);
    setError(undefined);
    try {
      const updated = await api(session).updateDeal(deal.id, status === "won"
        ? { status, agreedCents: Math.round(Number(amount) * 100) } : { status });
      client.setQueryData(dealKey(session.uid, deal.id), updated);
      void client.invalidateQueries({ queryKey: workspaceKey(session.uid) });
      setSaved(true);
    } catch (failure) {
      setError(failure);
    } finally {
      setPending(false);
    }
  }

  return <section className="panel detail-panel outcome-panel">
    <h2>Deal status</h2>
    <form className="form-stack" onSubmit={(event) => void save(event)}>
      <label>Status<select value={status} disabled={pending} onChange={(event) => { setStatus(event.target.value as DealStatus); setSaved(false); }}>
        {statuses.map((item) => <option value={item} key={item}>{statusLabels[item]}</option>)}</select></label>
      {status === "won" && <label>Agreed amount in USD<input type="number" step=".01" min=".01" max="1000000" required
        value={amount} disabled={pending} onChange={(event) => { setAmount(event.target.value); setSaved(false); }} /></label>}
      {error && <Notice error={error} />}{saved && <Notice>Deal status saved.</Notice>}
      <button className="button secondary" disabled={pending}>{pending ? "Saving…" : "Save status"}</button>
    </form>
  </section>;
}

export function DealPage() {
  const { id = "" } = useParams();
  const { workspace, session } = useWorkspace();
  const query = useQuery({ queryKey: dealKey(session.uid, id), queryFn: ({ signal }) => api(session).deal(id, signal) });
  if (query.isLoading) return <Busy label="Loading deal…" />;
  if (!query.data) return <><BackLink to="/deals">Negotiation Desk</BackLink><Notice error={query.error ?? new Error("Deal not found.")} /></>;
  const deal = query.data;
  return <>
    <BackLink to="/deals">Negotiation Desk</BackLink>
    <PageTitle title={deal.brandName ?? "Unnamed brand"} description={`${deal.channel} · Added ${shortDate(deal.createdAt)}${deal.source === "local" ? " · Local analysis" : ""}`}>
      <StatusPill status={deal.status} />
    </PageTitle>
    <div className="detail-grid">
      <DealInsights deal={deal} />
      <div className="insight-stack">
        <DraftPreview key={deal.id} deal={deal} unlocked={workspace.billing.plan === "lite"}
          load={(kind, signal) => api(session).draft(deal.id, kind, signal)} />
        <Outcome key={deal.id} deal={deal} />
        {deal.brandId && <Link className="button secondary" to={`/brands/${deal.brandId}`}><Plus size={16} /> Open in Brand Vault</Link>}
      </div>
    </div>
  </>;
}

export function DemoDealView({ deal }: { deal: Deal }) {
  return <>
    <BackLink to="/demo">Demo dashboard</BackLink>
    <PageTitle title={deal.brandName ?? "Sample brand"} description="Sample negotiation · Explore the analysis and reply drafts.">
      <Link className="button" to="/sign-up">Try it with your own offer</Link>
    </PageTitle>
    <div className="detail-grid"><DealInsights deal={deal} /><DraftPreview key={deal.id} deal={deal} unlocked demo
      load={(kind) => Promise.resolve({ text: draftReply(deal, kind, "Mia") })} /></div>
  </>;
}
