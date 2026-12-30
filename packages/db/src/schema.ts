import {
  boolean,
  check,
  doublePrecision,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import type { DealChannel, DealStatus, Extraction, Offer, Plan, ProfileInput } from "@talentforge/types";

export const profiles = pgTable("profiles", {
  userId: text("user_id").primaryKey(),
  name: text().notNull(),
  niche: text().notNull().default(""),
  platform: text().$type<ProfileInput["platform"]>().notNull().default("Instagram"),
  followers: integer().notNull().default(0),
  engagement: doublePrecision().notNull().default(0),
  floorCents: integer("floor_cents").notNull().default(0),
  strategy: integer().notNull().default(50),
  plan: text().$type<Plan>().notNull().default("free"),
  hasUsedFreeAnalysis: boolean("has_used_free_analysis").notNull().default(false),
  stripeCustomerId: text("stripe_customer_id").unique(),
  stripeCheckoutSessionId: text("stripe_checkout_session_id"),
}, (table) => [
  check("valid_plan", sql`${table.plan} in ('free', 'lite')`),
  check("valid_profile_rates", sql`${table.followers} >= 0 and ${table.engagement} between 0 and 100 and ${table.floorCents} >= 0 and ${table.strategy} between 0 and 100`),
]);

export const brands = pgTable("brands", {
  id: uuid().primaryKey().defaultRandom(),
  userId: text("user_id").notNull().references(() => profiles.userId, { onDelete: "cascade" }),
  name: text().notNull(),
  nameKey: text("name_key").notNull(),
  notes: text().notNull().default(""),
}, (table) => [
  unique("brand_name_per_creator").on(table.userId, table.nameKey),
  unique("brand_creator_id").on(table.userId, table.id),
]);

export const deals = pgTable("deals", {
  id: uuid().primaryKey().defaultRandom(),
  requestId: uuid("request_id").notNull(),
  userId: text("user_id").notNull().references(() => profiles.userId, { onDelete: "cascade" }),
  brandId: uuid("brand_id"),
  brandName: text("brand_name"),
  originalText: text("original_text").notNull(),
  channel: text().$type<DealChannel>().notNull(),
  status: text().$type<DealStatus>().notNull().default("analyzed"),
  offer: jsonb().$type<Offer>(),
  deliverables: jsonb().$type<Extraction["deliverables"]>().notNull(),
  risks: jsonb().$type<Extraction["risks"]>().notNull(),
  estimateCents: integer("estimate_cents").notNull(),
  agreedCents: integer("agreed_cents"),
  source: text().$type<"bedrock" | "local">().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  unique("deal_request_per_creator").on(table.userId, table.requestId),
  foreignKey({
    name: "deal_brand_creator",
    columns: [table.userId, table.brandId],
    foreignColumns: [brands.userId, brands.id],
  }),
  index("deal_creator_recent").on(table.userId, table.createdAt.desc(), table.id),
  check("valid_deal_status", sql`${table.status} in ('analyzed', 'negotiating', 'won', 'passed')`),
  check("valid_deal_amounts", sql`${table.estimateCents} > 0 and ((${table.status} = 'won' and ${table.agreedCents} is not null and ${table.agreedCents} > 0) or (${table.status} <> 'won' and ${table.agreedCents} is null))`),
]);
