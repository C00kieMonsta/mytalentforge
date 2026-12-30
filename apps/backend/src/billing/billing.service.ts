import {
  BadRequestException,
  HttpException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { profiles } from "@talentforge/db";
import type { Plan } from "@talentforge/types";
import { planPriceUsd } from "@talentforge/types/constants";
import { eq } from "drizzle-orm";
import Stripe from "stripe";
import type { Creator } from "../auth/auth.js";
import { Config } from "../config.js";
import { Database, type Transaction } from "../database.js";
import { lockProfile, WorkspacesService } from "../workspaces/workspaces.service.js";

const watchedEvents = new Set([
  "checkout.session.completed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
]);

@Injectable()
export class BillingService {
  private readonly client?: Stripe;
  private readonly logger = new Logger(BillingService.name);

  constructor(
    private readonly config: Config,
    private readonly database: Database,
    private readonly workspaces: WorkspacesService,
  ) {
    if (config.billingMode === "stripe" && config.stripeKey) {
      this.client = new Stripe(config.stripeKey, { timeout: 8_000, maxNetworkRetries: 1 });
    }
  }

  private stripe() {
    if (!this.client) throw new NotFoundException("Stripe is disabled in this environment.");
    return this.client;
  }

  private async stripeOperation<T>(action: () => Promise<T>) {
    try {
      return await action();
    } catch (error) {
      if (error instanceof HttpException) throw error;
      this.logger.warn(`Billing operation failed (${error instanceof Error ? error.name : "unknown"}).`);
      throw new ServiceUnavailableException("Billing is temporarily unavailable. Try again in a moment.");
    }
  }

  private async syncPlan(tx: Transaction, customer: string) {
    const stripe = this.stripe();
    let plan: Plan = "free";
    let hasSubscription = false;
    for await (const subscription of stripe.subscriptions.list({ customer, status: "all", limit: 50 })) {
      if (!subscription.items.data.some((item) => item.price.id === this.config.stripePrice)) continue;
      if (subscription.status !== "canceled" && subscription.status !== "incomplete_expired") {
        hasSubscription = true;
      }
      if (subscription.status === "active" || subscription.status === "trialing") {
        plan = "lite";
        break;
      }
    }
    await tx.update(profiles).set({ plan }).where(eq(profiles.stripeCustomerId, customer));
    return { plan, hasSubscription };
  }

  private async customerFor(creator: Creator) {
    const stripe = this.stripe();
    return this.database.db.transaction(async (tx) => {
      const profile = await lockProfile(tx, creator.uid);
      if (profile.stripeCustomerId) return profile.stripeCustomerId;
      const customer = await stripe.customers.create({
        email: creator.email,
        name: profile.name,
        metadata: { workspace_uid: creator.uid },
      }, { idempotencyKey: `talentforge-customer-${creator.uid}` });
      await tx.update(profiles).set({ stripeCustomerId: customer.id, plan: "free" })
        .where(eq(profiles.userId, creator.uid));
      return customer.id;
    });
  }

  async checkout(creator: Creator) {
    const stripe = this.stripe();
    const price = this.config.stripePrice!;
    await this.workspaces.ensureProfile(creator);

    return this.stripeOperation(async () => {
      const customer = await this.customerFor(creator);
      return this.database.db.transaction(async (tx) => {
        const profile = await lockProfile(tx, creator.uid);
        const { hasSubscription } = await this.syncPlan(tx, customer);
        if (hasSubscription) return this.portalSession(customer);

        const previous = profile.stripeCheckoutSessionId;
        if (previous) {
          const session = await stripe.checkout.sessions.retrieve(previous);
          if (session.status === "open" && session.url) return { url: session.url };
        }

        const configuredPrice = await stripe.prices.retrieve(price);
        if (!configuredPrice.active || configuredPrice.currency !== "usd" ||
          configuredPrice.unit_amount !== planPriceUsd * 100 || configuredPrice.recurring?.interval !== "month" ||
          configuredPrice.recurring.interval_count !== 1) {
          throw new ServiceUnavailableException("The Lite plan price is unavailable.");
        }
        const checkout = await stripe.checkout.sessions.create({
          customer,
          mode: "subscription",
          line_items: [{ price, quantity: 1 }],
          success_url: `${this.config.appOrigin}/billing?checkout=success`,
          cancel_url: `${this.config.appOrigin}/billing?checkout=canceled`,
        }, { idempotencyKey: `talentforge-checkout-${customer}-${previous ?? "first"}` });
        if (!checkout.url) throw new Error("Missing checkout URL");
        await tx.update(profiles).set({ stripeCheckoutSessionId: checkout.id }).where(eq(profiles.userId, creator.uid));
        return { url: checkout.url };
      });
    });
  }

  async portal(creator: Creator) {
    const [profile] = await this.database.db.select().from(profiles).where(eq(profiles.userId, creator.uid));
    if (!profile?.stripeCustomerId) throw new NotFoundException("There is no Stripe subscription to manage.");
    return this.stripeOperation(() => this.portalSession(profile.stripeCustomerId!));
  }

  private async portalSession(customer: string) {
    const session = await this.stripe().billingPortal.sessions.create({
      customer,
      return_url: `${this.config.appOrigin}/billing`,
    });
    return { url: session.url };
  }

  async refresh(creator: Creator) {
    this.stripe();
    await this.workspaces.ensureProfile(creator);
    return this.stripeOperation(() => this.database.db.transaction(async (tx) => {
      const profile = await lockProfile(tx, creator.uid);
      if (!profile.stripeCustomerId) return this.workspaces.billing(profile);
      const { plan } = await this.syncPlan(tx, profile.stripeCustomerId);
      return this.workspaces.billing({ ...profile, plan });
    }));
  }

  async activateLocal(creator: Creator) {
    if (this.config.production || this.config.billingMode !== "local") throw new NotFoundException();
    await this.workspaces.ensureProfile(creator);
    const [profile] = await this.database.db.update(profiles).set({ plan: "lite" })
      .where(eq(profiles.userId, creator.uid)).returning();
    return this.workspaces.billing(profile);
  }

  async webhook(body: Buffer | undefined, signature: string | undefined) {
    const stripe = this.stripe();
    if (!body || !signature) throw new BadRequestException("Missing Stripe signature.");

    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(body, signature, this.config.stripeWebhookSecret!);
    } catch {
      throw new BadRequestException("Invalid Stripe signature.");
    }

    if (watchedEvents.has(event.type)) {
      const object = event.data.object as Stripe.Checkout.Session | Stripe.Subscription;
      const customerId = typeof object.customer === "string" ? object.customer : object.customer?.id;
      if (customerId) {
        await this.stripeOperation(() => this.database.db.transaction(async (tx) => {
          const [profile] = await tx.select().from(profiles)
            .where(eq(profiles.stripeCustomerId, customerId)).for("update");
          if (profile) await this.syncPlan(tx, customerId);
        }));
      }
    }
    return { received: true };
  }
}
