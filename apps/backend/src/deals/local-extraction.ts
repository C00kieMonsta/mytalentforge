import type { Extraction } from "@talentforge/types";

const deliverablePatterns = [
  { format: "short_video", expression: /\b(?:(\d+)\s+)?((?:instagram\s+)?reels?|tiktok(?:\s+videos?)?|youtube shorts?)\b/i, label: "Short-form video" },
  { format: "story", expression: /\b(?:(\d+)\s+)?(?:story\s+frames?|stories|story)\b/i, label: "Story frame" },
  { format: "feed_post", expression: /\b(?:(\d+)\s+)?(?:feed posts?|static posts?|carousels?)\b/i, label: "Feed post" },
  { format: "long_video", expression: /\b(?:(\d+)\s+)?(?:youtube\s+videos?|dedicated videos?)\b/i, label: "Long-form video" },
] as const;

export function extractLocally(text: string): Extraction {
  const brandName =
    text.match(/^(?:brand|company):[ \t]*(.{1,120})$/im)?.[1] ??
    text.match(/\b(?:reaching out from|on behalf of|i work at|i'm with|i’m with)\s+([^.!?\n,]{1,120})/i)?.[1]?.split(/\s+(?:for|about|to|regarding)\s+/i)[0];
  const budgetLine = text.match(/\b(?:budget|offer|pay|fee|compensation)\b[^.!?\n]{0,80}(?:\.\d{2})?/gi)?.join(" ") ?? "";
  const fixedOffer = /\b(?:between|up to|no more than)\b|\d\s*[-–]\s*[$€£\d]/i.test(budgetLine)
    ? null
    : budgetLine.match(/([€£$]|\b(?:USD|EUR|GBP|CAD|AUD)\s*)\s*(\d[\d,]*(?:\.\d{1,2})?)(?:\s*\b(USD|EUR|GBP|CAD|AUD)\b)?/i)
      ?? budgetLine.match(/()(\d[\d,]*(?:\.\d{1,2})?)\s*\b(USD|EUR|GBP|CAD|AUD)\b/i);
  const currencySymbols: Record<string, string> = { "$": "USD", "€": "EUR", "£": "GBP" };
  const cents = fixedOffer ? Math.round(Number(fixedOffer[2].replaceAll(",", "")) * 100) : null;
  const deliverables = deliverablePatterns.flatMap(({ format, expression, label }) => {
    const match = text.match(expression);
    return match ? [{
      format,
      label: format === "short_video" ? match[2] : label,
      quantity: Math.max(1, Math.min(50, Number(match[1] ?? 1))),
    }] : [];
  });

  const risks: Extraction["risks"] = [];
  if (/paid (?:ad|social|usage)|whitelist|spark ads|usage rights/i.test(text)) {
    const duration = text.match(/\b\d{1,3}\s+(?:days?|months?|years?)\b/i)?.[0];
    risks.push({ kind: "paid_usage", detail: duration
      ? `The email mentions paid use and a ${duration} window. Confirm the scope.`
      : "The email mentions paid use. Confirm the placements and usage window." });
  }
  if (/\bexclusiv/i.test(text)) {
    risks.push({ kind: "exclusivity", detail: "Confirm the exclusivity category, duration, and expected fee." });
  }
  if (/\bnet\s*[- ]?\s*(?:60|90|120)\b|payment\s+(?:upon|after)\s+(?:approval|performance)/i.test(text)) {
    risks.push({ kind: "payment", detail: "The email suggests a long or conditional payment schedule. Confirm the due date." });
  }
  if (!deliverables.length) {
    risks.push({ kind: "scope", detail: "Confirm the deliverables and their quantities before quoting a rate." });
  }
  return {
    brandName: brandName?.trim() || null,
    deliverables,
    offer: fixedOffer && cents !== null && cents <= 100_000_000
      ? { amountCents: cents, currency: (fixedOffer[3] ?? currencySymbols[fixedOffer[1]] ?? fixedOffer[1]).trim().toUpperCase() }
      : null,
    risks,
  };
}
