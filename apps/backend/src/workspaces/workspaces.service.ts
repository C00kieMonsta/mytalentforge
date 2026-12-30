import { Injectable, NotFoundException } from "@nestjs/common";
import { brands, deals, profiles } from "@talentforge/db";
import type { Deal, DealSummary, Plan, ProfileInput, Workspace } from "@talentforge/types";
import { and, asc, desc, eq, getTableColumns } from "drizzle-orm";
import type { Creator } from "../auth/auth.js";
import { Config } from "../config.js";
import { Database, type Transaction } from "../database.js";

type ProfileRow = typeof profiles.$inferSelect;
const {
  userId: _owner,
  originalText: _original,
  requestId: _requestId,
  ...dealSummary
} = getTableColumns(deals);

function profileInput(row: ProfileRow): ProfileInput {
  const { name, niche, platform, followers, engagement, floorCents, strategy } = row;
  return { name, niche, platform, followers, engagement, floorCents, strategy };
}

function toSummary(row: Omit<typeof deals.$inferSelect, "userId" | "requestId" | "originalText">): DealSummary {
  return { ...row, createdAt: row.createdAt.toISOString() };
}

export function toDeal(row: typeof deals.$inferSelect): Deal {
  const { userId: _userId, requestId: _request, originalText, ...summary } = row;
  return { ...toSummary(summary), originalText };
}

export async function lockProfile(tx: Transaction, uid: string) {
  const [profile] = await tx.select().from(profiles).where(eq(profiles.userId, uid)).for("update");
  if (!profile) throw new NotFoundException("Workspace not found.");
  return profile;
}

@Injectable()
export class WorkspacesService {
  constructor(private readonly database: Database, private readonly config: Config) {}

  async ensureProfile(creator: Creator) {
    await this.database.db.insert(profiles)
      .values({ userId: creator.uid, name: creator.name })
      .onConflictDoNothing();
  }

  plan(profile: ProfileRow): Plan {
    if (this.config.billingMode === "unavailable") return "free";
    return this.config.billingMode === "stripe" && !profile.stripeCustomerId ? "free" : profile.plan;
  }

  billing(profile: ProfileRow): Workspace["billing"] {
    return {
      plan: this.plan(profile),
      mode: this.config.billingMode,
      hasUsedFreeAnalysis: profile.hasUsedFreeAnalysis,
      hasCustomer: Boolean(profile.stripeCustomerId),
    };
  }

  async get(creator: Creator): Promise<Workspace> {
    await this.ensureProfile(creator);
    const db = this.database.db;
    const [[profile], dealRows, brandRows] = await Promise.all([
      db.select().from(profiles).where(eq(profiles.userId, creator.uid)),
      db.select(dealSummary).from(deals).where(eq(deals.userId, creator.uid))
        .orderBy(desc(deals.createdAt), asc(deals.id)),
      db.select({ id: brands.id, name: brands.name, notes: brands.notes })
        .from(brands).where(eq(brands.userId, creator.uid)).orderBy(asc(brands.name)),
    ]);

    return {
      profile: profileInput(profile),
      deals: dealRows.map(toSummary),
      brands: brandRows,
      billing: this.billing(profile),
    };
  }

  async saveProfile(creator: Creator, input: ProfileInput) {
    await this.ensureProfile(creator);
    const [row] = await this.database.db.update(profiles).set(input)
      .where(eq(profiles.userId, creator.uid)).returning();
    return profileInput(row);
  }

  async saveNotes(uid: string, brandId: string, notes: string) {
    const [brand] = await this.database.db.update(brands).set({ notes })
      .where(and(eq(brands.userId, uid), eq(brands.id, brandId)))
      .returning({ id: brands.id, name: brands.name, notes: brands.notes });
    if (!brand) throw new NotFoundException("Brand not found.");
    return brand;
  }
}
