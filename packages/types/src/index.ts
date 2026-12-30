import { z } from "zod";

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

const amountCents = z.number().int().min(0).max(100_000_000);
const positiveAmountCents = amountCents.min(1);

export const profileInputSchema = z.object({
  name: z.string().trim().min(1).max(80),
  niche: z.string().trim().max(80),
  platform: z.enum(platforms),
  followers: z.number().int().min(0).max(100_000_000),
  engagement: z.number().min(0).max(100),
  floorCents: amountCents,
  strategy: z.number().int().min(0).max(100),
});

export const dealInputSchema = z.object({
  requestId: z.uuid(),
  originalText: z.string().trim().min(30).max(12_000),
  channel: z.enum(channels),
});

export const dealUpdateSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("won"), agreedCents: positiveAmountCents }),
  z.object({ status: z.enum(["analyzed", "negotiating", "passed"]) }),
]);

export const brandNotesSchema = z.object({ notes: z.string().trim().max(3_000) });
export const draftKindSchema = z.enum(["standard", "upsell"]);

export const extractionSchema = z.object({
  brandName: z.string().min(1).max(120).nullable(),
  deliverables: z
    .array(z.object({ format: z.enum(formats), label: z.string().min(1).max(180), quantity: z.number().int().min(1).max(50) }))
    .max(20),
  offer: z.object({ amountCents, currency: z.string().regex(/^[A-Z]{3}$/) }).nullable(),
  risks: z
    .array(z.object({ kind: z.enum(riskKinds), detail: z.string().min(1).max(240) }))
    .max(8),
});

export type ProfileInput = z.infer<typeof profileInputSchema>;
export type DealInput = z.infer<typeof dealInputSchema>;
export type DealUpdate = z.infer<typeof dealUpdateSchema>;
export type DealChannel = (typeof channels)[number];
export type DealStatus = (typeof statuses)[number];
export type DraftKind = z.infer<typeof draftKindSchema>;
export type Extraction = z.infer<typeof extractionSchema>;
export type Offer = NonNullable<Extraction["offer"]>;

export type DealSummary = Extraction & {
  id: string;
  brandId: string | null;
  channel: DealChannel;
  status: DealStatus;
  estimateCents: number;
  agreedCents: number | null;
  source: "bedrock" | "local";
  createdAt: string;
};

export type Deal = DealSummary & { originalText: string };
export type Brand = { id: string; name: string; notes: string };

export type BillingMode = "local" | "stripe" | "unavailable";
export type Plan = "free" | "lite";

export type Workspace = {
  profile: ProfileInput;
  deals: DealSummary[];
  brands: Brand[];
  billing: { mode: BillingMode; plan: Plan; hasUsedFreeAnalysis: boolean; hasCustomer: boolean };
};
