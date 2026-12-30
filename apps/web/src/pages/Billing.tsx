import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, Check, CreditCard, Sparkles } from "lucide-react";
import { money } from "@talentforge/domain";
import { planPriceUsd } from "@talentforge/types/constants";
import type { Workspace } from "@talentforge/types";
import { useSearchParams } from "react-router-dom";
import { api, workspaceKey } from "../services/api";
import { Notice, PageTitle, useWorkspace } from "../components/common";

export function BillingPage() {
  const { workspace, session } = useWorkspace();
  const { billing } = workspace;
  const [params, setParams] = useSearchParams();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<unknown>();
  const cache = useQueryClient();
  const refreshed = useRef(false);
  const checkout = params.get("checkout");

  async function act(action: "checkout" | "portal" | "refresh" | "local") {
    setError(undefined);
    setPending(true);
    try {
      const client = api(session);
      if (action === "checkout" || action === "portal") {
        const result = await client[action]();
        window.location.assign(result.url);
        return;
      }
      const updated = await client.billing(action);
      cache.setQueryData<Workspace>(workspaceKey(session.uid), (current) => current && ({ ...current, billing: updated }));
      if (updated.plan === "lite") setParams({}, { replace: true });
    } catch (failure) {
      setError(failure);
    } finally {
      setPending(false);
    }
  }

  useEffect(() => {
    if (checkout === "success" && billing.mode === "stripe" && !refreshed.current) {
      refreshed.current = true;
      void act("refresh");
    }
  }, [checkout, billing.mode]);

  return <>
    <PageTitle title="Billing" description="Manage your plan and see what’s included." />
    {checkout === "success" && billing.plan !== "lite" && <Notice>Waiting for Stripe to confirm your subscription. Refresh the status in a moment.</Notice>}
    {checkout === "canceled" && <Notice>Checkout was canceled. Your current plan remains active.</Notice>}
    {error != null && <Notice error={error} />}
    <div className="billing-grid">
      <section className="panel detail-panel">
        <div className="panel-title"><div className="heading-with-icon"><span className="metric-icon violet"><CreditCard size={22} /></span><div><h2>Current plan</h2><p>{billing.plan === "lite" ? "TalentForge Lite" : "Free"}</p></div></div>
          <span className="pill">{billing.plan === "lite" ? "Lite" : "Free"}</span></div>
        <p className="estimate-note">{billing.plan === "lite" ? "Standard and Upsell replies are available in your Negotiation Desk."
          : billing.hasUsedFreeAnalysis ? "You’ve used your free offer analysis." : "You have one free analysis available."}</p>
        {billing.mode === "stripe" && billing.hasCustomer && <div className="billing-actions">
          <button className="button secondary" disabled={pending} onClick={() => void act("portal")}>Manage billing <ArrowUpRight size={16} /></button>
          <button className="button ghost" disabled={pending} onClick={() => void act("refresh")}>Refresh status</button>
        </div>}
      </section>
      <section className="panel detail-panel lite-panel">
        <span className="metric-icon violet"><Sparkles size={22} /></span>
        <h2>TalentForge Lite</h2><p className="lite-price"><strong>{money(planPriceUsd * 100)}</strong> USD / month</p>
        <ul className="lite-features"><li><Check size={16} /> More offer analyses</li><li><Check size={16} /> Standard and Upsell replies</li><li><Check size={16} /> Deal history and Brand Vault</li></ul>
        {billing.plan === "free" && (billing.mode === "unavailable"
          ? <Notice>Lite subscriptions are unavailable right now.</Notice>
          : <button className="button" disabled={pending} onClick={() => void act(billing.mode === "local" ? "local" : "checkout")}>
            {pending ? "Please wait…" : billing.mode === "local" ? "Activate local test plan" : "Upgrade to Lite"}
            <ArrowUpRight size={16} /></button>)}
        {billing.mode === "local" && <p className="estimate-note">Local testing only. No payment is collected.</p>}
      </section>
    </div>
  </>;
}
