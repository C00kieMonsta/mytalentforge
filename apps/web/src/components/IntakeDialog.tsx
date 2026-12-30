import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { FileText, LoaderCircle, LockKeyhole, Zap } from "lucide-react";
import { sampleEmail } from "@talentforge/domain";
import { channels, type DealInput, type Workspace } from "@talentforge/types";
import { Link, useNavigate } from "react-router-dom";
import type { Session } from "../auth/session";
import { api, ApiError, dealKey, workspaceKey } from "../services/api";
import { Modal, Notice } from "./common";

const newIntake = (): DealInput => ({ requestId: crypto.randomUUID(), originalText: "", channel: "Email" });

function savedIntake(key: string) {
  try {
    const raw = sessionStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as DealInput;
      if (typeof parsed.requestId === "string" && typeof parsed.originalText === "string" && channels.includes(parsed.channel)) return parsed;
    }
  } catch {
    // The form still works if browser storage is unavailable or has expired.
  }
  return newIntake();
}

export function IntakeDialog({ open, onOpenChange, session, billing }: {
  open: boolean; onOpenChange: (open: boolean) => void; session: Session; billing: Workspace["billing"];
}) {
  const localKey = `talentforge/intake/${session.uid}`;
  const [input, setInput] = useState(() => savedIntake(localKey));
  const [storageError, setStorageError] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<unknown>();
  const cache = useQueryClient();
  const navigate = useNavigate();
  const needPlan = (billing.plan === "free" && billing.hasUsedFreeAnalysis)
    || (error instanceof ApiError && error.code === "UPGRADE_REQUIRED");

  function edit(changes: Partial<DealInput>) {
    const next = { ...input, ...changes, requestId: crypto.randomUUID() };
    setInput(next);
    setError(undefined);
    try {
      sessionStorage.setItem(localKey, JSON.stringify(next));
    } catch {
      setStorageError(true);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending || needPlan) return;
    setError(undefined);
    setPending(true);
    try {
      const deal = await api(session).analyze(input);
      cache.setQueryData(dealKey(session.uid, deal.id), deal);
      void cache.invalidateQueries({ queryKey: workspaceKey(session.uid) });
      try {
        sessionStorage.removeItem(localKey);
      } catch {
        setStorageError(true);
      }
      setInput(newIntake());
      navigate(`/deals/${deal.id}`);
    } catch (failure) {
      setError(failure);
    } finally {
      setPending(false);
    }
  }

  return <Modal open={open} onOpenChange={(value) => { if (!pending) onOpenChange(value); }}
    title="Analyze new deal" description="Paste the message from a brand to check the offer, scope, and terms.">
    {error ? <Notice error={error} /> : needPlan &&
      <Notice>{billing.mode === "unavailable" ? "You’ve used your free analysis. Lite subscriptions are unavailable right now." : "You’ve used your free analysis. Upgrade to Lite to analyze another offer."}</Notice>}
    <form className="form-stack intake-form" onSubmit={(event) => void submit(event)}>
      <div className="intake-options">
        <label>Channel<select value={input.channel} onChange={(event) => edit({ channel: event.target.value as DealInput["channel"] })} disabled={pending}>
          {channels.map((channel) => <option key={channel}>{channel}</option>)}
        </select></label>
        <button className="button ghost" type="button" onClick={() => edit({ originalText: sampleEmail })} disabled={pending}>
          <FileText size={16} /> Use a sample offer
        </button>
      </div>
      <label>Brand message<textarea rows={8} required minLength={30} maxLength={12_000}
        value={input.originalText} onChange={(event) => edit({ originalText: event.target.value })}
        placeholder="Paste an email or DM here…" disabled={pending} /></label>
      <div className="intake-meta"><span><LockKeyhole size={13} /> Saved to your workspace after analysis.</span><span>{input.originalText.length.toLocaleString()} / 12,000</span></div>
      {storageError && <Notice>Keep this tab open to retain your draft. Browser storage is unavailable.</Notice>}
      <div className="dialog-actions">
        <button className="button secondary" type="button" onClick={() => onOpenChange(false)} disabled={pending}>Close</button>
        {needPlan ? <Link className="button" to="/billing">View Lite</Link> :
          <button className="button" disabled={pending || input.originalText.trim().length < 30}>
            {pending ? <LoaderCircle className="spin" size={17} /> : <Zap size={17} />}
            {pending ? "Analyzing offer…" : "Analyze deal"}
          </button>}
      </div>
    </form>
  </Modal>;
}
