import {
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { brands, deals, profiles } from "@talentforge/db";
import { draftReply, estimateDeal } from "@talentforge/domain";
import type { Deal, DealInput, DealUpdate, DraftKind } from "@talentforge/types";
import { and, eq, gte, sql } from "drizzle-orm";
import type { Creator } from "../auth/auth.js";
import { Database } from "../database.js";
import { lockProfile, toDeal, WorkspacesService } from "../workspaces/workspaces.service.js";
import { OfferAnalysisService } from "./offer-analysis.service.js";

function upgrade(message: string) {
  return new HttpException({ code: "UPGRADE_REQUIRED", message }, HttpStatus.PAYMENT_REQUIRED);
}

@Injectable()
export class DealsService {
  constructor(
    private readonly database: Database,
    private readonly workspaces: WorkspacesService,
    private readonly analysis: OfferAnalysisService,
  ) {}

  async analyze(creator: Creator, input: DealInput): Promise<Deal> {
    await this.workspaces.ensureProfile(creator);
    return this.database.db.transaction(async (tx) => {
      // Serialize quota checks and deal creation for each workspace.
      const profile = await lockProfile(tx, creator.uid);
      const [saved] = await tx.select().from(deals).where(and(
        eq(deals.userId, creator.uid), eq(deals.requestId, input.requestId),
      ));
      if (saved) {
        if (saved.originalText !== input.originalText || saved.channel !== input.channel) {
          throw new ConflictException("This request already saved a different offer.");
        }
        return toDeal(saved);
      }

      const isFree = this.workspaces.plan(profile) === "free";
      if (isFree && profile.hasUsedFreeAnalysis) {
        throw upgrade("Your free analysis has been used. Get Lite to analyze another offer.");
      }
      const [{ total }] = await tx.select({ total: sql<number>`count(*)::int` }).from(deals)
        .where(and(eq(deals.userId, creator.uid), gte(deals.createdAt, sql`now() - interval '1 hour'`)));
      if (total >= 20) {
        throw new HttpException("You can analyze up to 20 offers per hour. Try again later.", 429);
      }

      const { extraction, source } = await this.analysis.extract(input.originalText);
      const brandName = extraction.brandName?.trim().replace(/\s+/g, " ") || null;
      let brandId: string | null = null;
      if (brandName) {
        const nameKey = brandName.normalize("NFKC").toLowerCase();
        const [brand] = await tx.insert(brands).values({ userId: creator.uid, name: brandName, nameKey })
          .onConflictDoUpdate({ target: [brands.userId, brands.nameKey], set: { nameKey } })
          .returning({ id: brands.id });
        brandId = brand.id;
      }

      const [created] = await tx.insert(deals).values({
        ...input,
        ...extraction,
        brandName,
        brandId,
        userId: creator.uid,
        source,
        estimateCents: estimateDeal(profile, extraction),
      }).returning();
      if (isFree) {
        await tx.update(profiles).set({ hasUsedFreeAnalysis: true }).where(eq(profiles.userId, creator.uid));
      }
      return toDeal(created);
    });
  }

  async get(uid: string, id: string) {
    const [deal] = await this.database.db.select().from(deals).where(and(eq(deals.userId, uid), eq(deals.id, id)));
    if (!deal) throw new NotFoundException("Deal not found.");
    return toDeal(deal);
  }

  async update(uid: string, id: string, input: DealUpdate) {
    const [deal] = await this.database.db.update(deals).set({
      status: input.status,
      agreedCents: input.status === "won" ? input.agreedCents : null,
    }).where(and(eq(deals.userId, uid), eq(deals.id, id))).returning();
    if (!deal) throw new NotFoundException("Deal not found.");
    return toDeal(deal);
  }

  async draft(creator: Creator, id: string, kind: DraftKind) {
    const deal = await this.get(creator.uid, id);
    const [profile] = await this.database.db.select().from(profiles).where(eq(profiles.userId, creator.uid));
    if (this.workspaces.plan(profile) !== "lite") {
      throw upgrade("Get Lite to unlock Standard and Upsell replies.");
    }
    return { text: draftReply(deal, kind, profile.name) };
  }
}
