import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

// The packages the integration page and backend import by name, through their built dist.
const PACKAGES = [
  ["@priemskiyyy/porter", "packages/core"],
  ["@priemskiyyy/porter-gcs", "packages/adapters/gcs"],
  ["@priemskiyyy/porter-http", "packages/adapters/http"],
  ["@priemskiyyy/porter-s3", "packages/adapters/s3"],
  ["@priemskiyyy/porter-supabase", "packages/adapters/supabase"],
  ["@priemskiyyy/porter-tus", "packages/adapters/tus"],
  ["@priemskiyyy/porter-xhr", "packages/adapters/xhr"],
];

const COMPOSE = ["compose", "-f", "integration/compose.yaml"];

const root = new URL("..", import.meta.url);

const run = (command, args) =>
  spawnSync(command, args, { cwd: root, stdio: "inherit" }).status ?? 1;

const isBuilt = ([, directory]) =>
  existsSync(new URL(`${directory}/dist/index.js`, root));

// Ctrl+C reaches the child too; this process stays to remove the containers.
process.on("SIGINT", () => {});

if (!PACKAGES.every(isBuilt)) {
  const filters = PACKAGES.flatMap(([name]) => ["--filter", name]);

  if (run("pnpm", [...filters, "build"]) !== 0) {
    process.exit(1);
  }
}

let status = 1;

try {
  if (run("docker", [...COMPOSE, "up", "-d", "--wait"]) === 0) {
    status = run("pnpm", [
      "exec",
      "playwright",
      "test",
      "-c",
      "integration/playwright.config.ts",
      ...process.argv.slice(2),
    ]);
  }
} finally {
  run("docker", [...COMPOSE, "down", "-v"]);
}

process.exit(status);
