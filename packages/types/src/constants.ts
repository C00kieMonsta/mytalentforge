export const planPriceUsd = 29;
export const platforms = ["Instagram", "TikTok", "YouTube", "Other"] as const;
export const channels = ["Email", "DM", "Other"] as const;
export const statuses = ["analyzed", "negotiating", "won", "passed"] as const;
export const formats = ["short_video", "story", "feed_post", "long_video", "other"] as const;
export const riskKinds = ["paid_usage", "exclusivity", "payment", "scope"] as const;

export const riskLabels = {
  paid_usage: "Paid usage",
  exclusivity: "Exclusivity",
  payment: "Payment terms",
  scope: "Scope to clarify",
} as const;

