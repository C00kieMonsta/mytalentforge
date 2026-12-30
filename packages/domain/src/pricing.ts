import type { DealSummary, Extraction, ProfileInput } from "@talentforge/types";

const formatWeights = { short_video: 1, story: 0.15, feed_post: 0.7, long_video: 2, other: 1 };
const roundRate = (cents: number) => Math.round(cents / 2500) * 2500;

export function baselineRate(profile: ProfileInput) {
  const scale = 175 + (profile.followers / 1000) * 12;
  const engagement = 0.8 + Math.min(profile.engagement, 12) / 10;
  const strategy = 0.8 + (profile.strategy / 100) * 0.4;
  return Math.max(profile.floorCents, roundRate(scale * engagement * strategy * 100));
}

export function estimateDeal(profile: ProfileInput, extraction: Extraction) {
  const scope = extraction.deliverables.reduce(
    (total, item) => total + formatWeights[item.format] * item.quantity,
    0,
  );
  const paidUsage = extraction.risks.some((risk) => risk.kind === "paid_usage") ? 0.25 : 0;
  const exclusivity = extraction.risks.some((risk) => risk.kind === "exclusivity") ? 0.2 : 0;
  const subtotal = baselineRate(profile) * (scope || 1);
  return Math.min(100_000_000, Math.max(Math.ceil(subtotal), 2500, roundRate(subtotal * (1 + paidUsage + exclusivity))));
}

export function askFor(deal: Pick<DealSummary, "estimateCents" | "offer">) {
  const offeredUsd = deal.offer?.currency === "USD" ? deal.offer.amountCents : 0;
  return Math.max(deal.estimateCents, offeredUsd);
}

export function fairness(deal: Pick<DealSummary, "offer" | "estimateCents">) {
  if (!deal.offer) return { label: "No offer yet", ratio: null, tone: "neutral" } as const;
  if (deal.offer.currency !== "USD") {
    return { label: "Different currency", ratio: null, tone: "neutral" } as const;
  }

  const ratio = deal.offer.amountCents / deal.estimateCents;
  if (ratio < 0.85) return { label: "Below estimate", ratio, tone: "caution" } as const;
  if (ratio <= 1.15) return { label: "Within range", ratio, tone: "positive" } as const;
  return { label: "Above estimate", ratio, tone: "positive" } as const;
}

export const statusLabels = {
  analyzed: "Analyzed",
  negotiating: "Negotiating",
  won: "Won",
  passed: "Passed",
} as const;

export function dealMetrics(deals: DealSummary[]) {
  let potentialLift = 0;
  let booked = 0;
  let realizedLift = 0;
  let active = 0;
  for (const deal of deals) {
    const offer = deal.offer?.currency === "USD" ? deal.offer.amountCents : null;
    if (deal.status === "analyzed" || deal.status === "negotiating") {
      active += 1;
      if (offer !== null) potentialLift += Math.max(0, deal.estimateCents - offer);
    }
    if (deal.status === "won" && deal.agreedCents !== null) {
      booked += deal.agreedCents;
      if (offer !== null) realizedLift += deal.agreedCents - offer;
    }
  }
  return { potentialLift, booked, realizedLift, active, analyzed: deals.length };
}

export function money(cents: number, currency = "USD") {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    currencyDisplay: currency === "USD" ? "symbol" : "code",
    maximumFractionDigits: cents % 100 ? 2 : 0,
    minimumFractionDigits: cents % 100 ? 2 : 0,
  }).format(cents / 100);
}
