import { sampleDeal, sampleProfile } from "@talentforge/domain";
import type { Deal, Workspace } from "@talentforge/types";
import { Link, Navigate, Outlet, useParams } from "react-router-dom";
import { Shell } from "../components/Shell";
import { DashboardView } from "./Dashboard";
import { DemoDealView } from "./DealPage";

const sampleDeals: Deal[] = [
  sampleDeal,
  {
    id: "harbor-example", brandId: "harbor", brandName: "Harbor Coffee",
    originalText: "Hi Mia, would you film one product Reel and one Story for our new blend? Our total budget is $750 USD. We have some flexibility on the posting date.",
    channel: "DM", status: "negotiating", source: "local", createdAt: "2026-06-05T12:00:00.000Z",
    deliverables: [{ format: "short_video", label: "Instagram Reel", quantity: 1 }, { format: "story", label: "Instagram Story", quantity: 1 }],
    risks: [], offer: { amountCents: 75_000, currency: "USD" }, estimateCents: 90_000, agreedCents: null,
  },
  {
    id: "fieldwork-example", brandId: "fieldwork", brandName: "Fieldwork Goods",
    originalText: "Hi Mia, we're from Fieldwork Goods. We'd love two TikTok videos to introduce our summer collection. We can offer $1,100 USD for both, paid 30 days after delivery.",
    channel: "Email", status: "won", source: "local", createdAt: "2026-05-29T12:00:00.000Z",
    deliverables: [{ format: "short_video", label: "TikTok video", quantity: 2 }],
    risks: [], offer: { amountCents: 110_000, currency: "USD" }, estimateCents: 165_000, agreedCents: 155_000,
  },
];
const demoWorkspace: Workspace = {
  profile: sampleProfile,
  deals: sampleDeals,
  brands: [],
  billing: { mode: "unavailable", plan: "free", hasCustomer: false, hasUsedFreeAnalysis: false },
};

export function DemoFrame() {
  return <Shell demo workspace={demoWorkspace}><Outlet /></Shell>;
}

export function DemoDashboard() {
  return <DashboardView demo workspace={demoWorkspace} />;
}

export function DemoDeal() {
  const { id } = useParams();
  const deal = sampleDeals.find((item) => item.id === id);
  if (!deal) return <Navigate to="/demo" replace />;
  return <DemoDealView deal={deal} />;
}

export function MissingPage() {
  return <div className="load-error"><h1>Page not found</h1><p>This page may have moved.</p><Link className="button" to="/">Back to dashboard</Link></div>;
}
