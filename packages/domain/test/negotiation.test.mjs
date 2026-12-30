import assert from "node:assert/strict";
import test from "node:test";
import {
  askFor, baselineRate, dealMetrics, draftReply, estimateDeal, fairness, sampleDeal, sampleProfile,
} from "../dist/index.js";

test("the sample scope and paid usage are included in the estimate", () => {
  assert.equal(estimateDeal(sampleProfile, sampleDeal), 120_000);
  assert.deepEqual(fairness(sampleDeal), { label: "Below estimate", ratio: 0.5, tone: "caution" });
  assert.equal(baselineRate(sampleProfile), sampleProfile.floorCents);
});

test("partial deliverables are stored as whole cents", () => {
  const profile = { ...sampleProfile, floorCents: 58_001 };
  const deal = { ...sampleDeal, risks: [], deliverables: [{ format: "story", label: "Story", quantity: 1 }] };
  assert.equal(estimateDeal(profile, deal), 8_701);
});

test("USD lifts ignore offers in other currencies and distinguish missing and zero offers", () => {
  const noOffer = { ...sampleDeal, offer: null };
  const noBudget = { ...sampleDeal, offer: { amountCents: 0, currency: "USD" } };
  const otherCurrency = { ...sampleDeal, offer: { amountCents: 60_000, currency: "EUR" } };
  assert.equal(fairness(noOffer).ratio, null);
  assert.equal(fairness(noBudget).ratio, 0);
  assert.equal(fairness(otherCurrency).label, "Different currency");
  assert.deepEqual(dealMetrics([sampleDeal, { ...otherCurrency, status: "won", agreedCents: 80_000 }]), {
    potentialLift: 60_000, booked: 80_000, realizedLift: 0, active: 1, analyzed: 2,
  });
});

test("reply drafts keep the ask at or above a USD offer and confirm other currencies", () => {
  const strongOffer = { ...sampleDeal, offer: { amountCents: 150_000, currency: "USD" } };
  const euroOffer = { ...sampleDeal, offer: { amountCents: 150_000, currency: "EUR" } };
  assert.equal(askFor(strongOffer), 150_000);
  assert.match(draftReply(strongOffer, "upsell", "Mia"), /\$1,875 USD/);
  assert.match(draftReply(euroOffer, "standard", "Mia"), /confirm your budget in EUR/);
  assert.doesNotMatch(draftReply(euroOffer, "standard", "Mia"), /\$/);
});
