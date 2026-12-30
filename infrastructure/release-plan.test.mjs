import assert from "node:assert/strict";
import test from "node:test";
import { affectsApp, apps, planRelease } from "./release-plan.mjs";

const impacts = (path) => apps.filter((app) => affectsApp(app, path));

test("changed apps select only their part of the production release", () => {
  assert.deepEqual(impacts("apps/web/src/auth/AuthPage.tsx"), ["web"]);
  assert.deepEqual(impacts("apps/backend/src/main.ts"), ["backend"]);
  assert.deepEqual(impacts("apps/landing/public/talentforge.svg"), ["landing"]);
});

test("shared inputs deploy their consumers, while docs and tests skip production", () => {
  assert.deepEqual(impacts("packages/ui/src/base.css"), ["landing", "web"]);
  assert.deepEqual(impacts("packages/db/migrations/0001_change.sql"), ["backend"]);
  assert.deepEqual(impacts("packages/domain/src/pricing.ts"), apps);
  assert.deepEqual(impacts("pnpm-lock.yaml"), apps);
  assert.deepEqual(impacts("packages/domain/test/negotiation.test.mjs"), []);
  assert.deepEqual(impacts("README.md"), []);
  assert.deepEqual(impacts(".github/workflows/deploy.yml"), []);
});

test("releases reconcile against the last successful fingerprints", () => {
  const previous = { backend: "b1", landing: "l1", web: "w1" };
  assert.deepEqual(planRelease({ ...previous }, previous), []);
  assert.deepEqual(planRelease({ ...previous, web: "w2" }, previous), ["web"]);
  assert.deepEqual(planRelease({ ...previous, backend: "b2", landing: "l2" }, previous), ["backend", "landing"]);
  assert.deepEqual(planRelease(previous, null, ["README.md"]), []);
  assert.deepEqual(planRelease(previous, null, ["apps/landing/index.html"]), apps);
});
