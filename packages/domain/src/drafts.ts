import type { DealSummary, DraftKind } from "@talentforge/types";
import { askFor, money } from "./pricing.js";

export function draftReply(deal: DealSummary, kind: DraftKind, creatorName: string) {
  const brand = deal.brandName ? `${deal.brandName} team` : "there";
  const scope = deal.deliverables.length
    ? deal.deliverables.map((item) => `${item.quantity} × ${item.label}`).join(", ")
    : "the deliverables we agree on";
  const otherCurrency = deal.offer && deal.offer.currency !== "USD";
  const ask = askFor(deal);
  const scopeLine = otherCurrency
    ? `For ${scope}, could you confirm your budget in ${deal.offer?.currency}? I can share a final rate once we confirm the scope.`
    : `My proposed rate is ${money(ask)} USD for ${scope}, subject to the final timeline and usage terms.`;
  const addOn = kind === "upsell"
    ? otherCurrency
      ? "I can also quote an optional short edit for a second placement once we settle the base scope."
      : `If you’d like an extra short edit for a second placement, I can include it at ${money(Math.round(ask * 1.25 / 100) * 100)} USD for the package.`
    : "";
  const terms = deal.risks.some((risk) => risk.kind === "paid_usage" || risk.kind === "exclusivity")
    ? "Could you confirm the usage window, placements, and any exclusivity? We can price those terms once we have the details."
    : "Could you share your target date and confirm the payment and usage terms?";
  return [
    `Hi ${brand},`,
    "Thanks for reaching out. I’d love to hear more about the campaign.",
    scopeLine,
    addOn,
    terms,
    `Thanks,\n${creatorName}`,
  ].filter(Boolean).join("\n\n");
}
