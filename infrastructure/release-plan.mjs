import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const apps = ["backend", "landing", "web"];

const inputs = {
  backend: ["apps/backend/", "packages/db/", "packages/domain/", "packages/types/"],
  landing: ["apps/landing/", "packages/domain/", "packages/types/", "packages/ui/"],
  web: ["apps/web/", "packages/domain/", "packages/types/", "packages/ui/"],
};

const shared = new Set([
  ".nvmrc",
  ".npmrc",
  "package.json",
  "pnpm-lock.yaml",
  "pnpm-workspace.yaml",
  "tsconfig.base.json",
  "infrastructure/Caddyfile",
  "infrastructure/backup.sh",
  "infrastructure/install-release.sh",
  "infrastructure/talentforge-backup.service",
  "infrastructure/talentforge-backup.timer",
]);

function deployable(path) {
  return !/\.md$/i.test(path) && !/(^|\/)(test|tests|__tests__)(\/|$)/.test(path);
}

export function affectsApp(app, path) {
  if (!deployable(path)) return false;
  if (shared.has(path)) return true;
  if (app === "backend" && path === "infrastructure/talentforge-api.service") return true;
  if (path === "tsconfig.web.json") return app !== "backend";
  if (path === "tsconfig.node.json") return true;
  return inputs[app].some((prefix) => path.startsWith(prefix));
}

export function planRelease(current, previous, changedPaths) {
  if (previous) return apps.filter((app) => current[app] !== previous[app]);
  // The first meaningful push initializes the release manifest. Docs-only pushes can skip.
  if (changedPaths && !changedPaths.some((path) => apps.some((app) => affectsApp(app, path)))) {
    return [];
  }
  return [...apps];
}

function gitPaths(args) {
  return execFileSync("git", args, { encoding: "utf8", maxBuffer: 8 * 1024 * 1024 })
    .split("\0").filter(Boolean);
}

function snapshot() {
  const sources = [...new Set(gitPaths(["ls-files", "-z", "--cached", "--others", "--exclude-standard"]))]
    .filter((path) => apps.some((app) => affectsApp(app, path)) && existsSync(path))
    .sort()
    .map((path) => [path, createHash("sha256").update(readFileSync(path)).digest("hex")]);
  const settings = {
    backend: [process.env.VITE_API_URL, process.env.VITE_WEB_URL, process.env.VITE_COGNITO_USER_POOL_ID, process.env.VITE_COGNITO_CLIENT_ID],
    landing: [process.env.VITE_WEB_URL],
    web: [process.env.VITE_API_URL, process.env.VITE_HOME_URL, process.env.VITE_COGNITO_ISSUER, process.env.VITE_COGNITO_CLIENT_ID, process.env.VITE_COGNITO_DOMAIN],
  };
  return Object.fromEntries(apps.map((app) => [
    app,
    createHash("sha256").update(JSON.stringify([
      settings[app],
      sources.filter(([path]) => affectsApp(app, path)),
    ])).digest("hex"),
  ]));
}

function readState(path) {
  if (!path || !existsSync(path)) return null;
  const state = JSON.parse(readFileSync(path, "utf8"));
  if (!state || Array.isArray(state) || typeof state !== "object" ||
    Object.entries(state).some(([app, hash]) => !apps.includes(app) || !/^[a-f0-9]{64}$/.test(hash))) {
    throw new Error(`Invalid deployment manifest: ${path}`);
  }
  return state;
}

function previousPushPaths(before) {
  if (!before || !/^[a-f0-9]{40}$/.test(before) || /^0+$/.test(before)) return undefined;
  try {
    return gitPaths(["diff", "--no-renames", "--name-only", "-z", before, "HEAD"]);
  } catch {
    // A force-push can make the old tree unavailable. Initialize all apps in that case.
    return undefined;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [mode, first, second] = process.argv.slice(2);
  if (mode === "snapshot") console.log(JSON.stringify(snapshot()));
  else if (mode === "plan") console.log(planRelease(readState(first), readState(second), previousPushPaths(process.env.DEPLOY_BEFORE_SHA)).join(" "));
  else if (mode === "merge") console.log(JSON.stringify({ ...readState(first), ...readState(second) }));
  else throw new Error("Specify snapshot, plan, or merge.");
}
