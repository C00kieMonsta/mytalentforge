import type { Deal, ProfileInput } from "@talentforge/types";
import { estimateDeal } from "./pricing.js";

export const sampleEmail = `Hi Mia,

I’m reaching out from Solstice Studio for our summer launch. We’d love to book 1 Instagram Reel and 3 Story frames. Our total budget is $600 USD.

We’d also like to run the Reel as a paid ad for 90 days. Could you send through your rate and next available date?

Thanks,
Avery
Solstice Studio`;

export const sampleProfile: ProfileInput = {
  name: "Mia Chen",
  niche: "Lifestyle",
  platform: "Instagram",
  followers: 24_000,
  engagement: 3,
  floorCents: 66_000,
  strategy: 50,
};

const example = {
  brandName: "Solstice Studio",
  deliverables: [
    { format: "short_video", label: "Instagram Reel", quantity: 1 },
    { format: "story", label: "Story frame", quantity: 3 },
  ],
  offer: { amountCents: 60_000, currency: "USD" },
  risks: [{ kind: "paid_usage", detail: "The brand wants to run the Reel as a paid ad for 90 days." }],
} satisfies Pick<Deal, "brandName" | "deliverables" | "offer" | "risks">;

export const sampleDeal: Deal = {
  ...example,
  brandId: "solstice",
  id: "solstice-example",
  originalText: sampleEmail,
  channel: "Email",
  source: "local",
  status: "analyzed",
  estimateCents: estimateDeal(sampleProfile, example),
  agreedCents: null,
  createdAt: "2026-06-08T12:00:00.000Z",
};
