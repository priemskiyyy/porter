import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, openSync } from "node:fs";
import { createServer } from "node:net";

// The device checks in Expo Go on the booted iOS simulator. The device
// backend and Metro start here, the simulator opens the app, the app posts
// its reports to the backend, and this runner reads them back. It boots,
// installs and stops nothing on the simulator.
const BACKEND = "http://localhost:4510";
const REPORT_TIMEOUT = 300_000;
const START_TIMEOUT = 120_000;

const root = new URL("..", import.meta.url);
const log = new URL(".artifacts/device-metro.log", root);

const run = (command, args) =>
  spawnSync(command, args, { cwd: root, stdio: "inherit" }).status ?? 1;

// Each in a process group of its own, so stopping it stops what it started
// and nothing else.
const start = (command, args, { cwd, output }) =>
  spawn(command, args, {
    cwd: new URL(cwd, root),
    detached: true,
    stdio: ["ignore", output, output],
    env: { ...process.env, CI: "1" },
  });

const stop = (child) => {
  try {
    process.kill(-child.pid, "SIGTERM");
  } catch {
    // It has already exited.
  }
};

const delay = (duration) =>
  new Promise((resolve) => {
    setTimeout(resolve, duration);
  });

// Polls once a second until `read` answers something other than null.
const waitFor = async (read, what, timeout) => {
  for (let waited = 0; waited < timeout; waited += 1_000) {
    const value = await read().catch(() => null);

    if (value !== null) {
      return value;
    }

    await delay(1_000);
  }

  throw new Error(`Timed out after ${timeout / 1_000} s waiting for ${what}.`);
};

// Expo Go reloads a project only when its URL changes, so every run serves
// Metro on a port of its own.
const getFreePort = () =>
  new Promise((resolve) => {
    const server = createServer();

    server.listen(0, () => {
      const { port } = server.address();

      server.close(() => {
        resolve(port);
      });
    });
  });

const readReports = async () => {
  const response = await fetch(`${BACKEND}/device/report`);

  if (response.status !== 200) {
    return null;
  }

  return response.json();
};

const isMetroRunning = (port) => async () => {
  const response = await fetch(`http://127.0.0.1:${port}/status`);
  const status = await response.text();

  if (status !== "packager-status:running") {
    return null;
  }

  return true;
};

const isBackendUp = async () => {
  const response = await fetch(`${BACKEND}/health`);

  if (!response.ok) {
    return null;
  }

  return true;
};

const getLine = (report) => {
  if (report.status === "passed") {
    return `PASS ${report.suite}: ${report.passed.length} checks`;
  }

  return `FAIL ${report.suite}: ${report.message} ${report.cause ?? ""}`;
};

if (
  spawnSync(
    "xcrun",
    ["simctl", "get_app_container", "booted", "host.exp.Exponent"],
    {
      stdio: "ignore",
    },
  ).status !== 0
) {
  console.error("Boot an iOS simulator with Expo Go installed first.");
  process.exit(1);
}

// The app imports the packages by name, through their built dist.
if (
  run("pnpm", [
    "--filter",
    "@priemskiyyy/porter",
    "--filter",
    "@priemskiyyy/porter-expo",
    "--filter",
    "@priemskiyyy/porter-xhr",
    "build",
  ]) !== 0
) {
  process.exit(1);
}

// The device backend: the echo server and the report route, and no Docker.
if (
  run("pnpm", [
    "--dir",
    "integration",
    "exec",
    "vite",
    "build",
    "--ssr",
    "backend/device.ts",
    "--outDir",
    "dist/device",
  ]) !== 0
) {
  process.exit(1);
}

mkdirSync(new URL(".artifacts", root), { recursive: true });

const output = openSync(log, "w");
const port = await getFreePort();

const backend = start("node", ["integration/dist/device/device.js"], {
  cwd: ".",
  output: "inherit",
});

const metro = start("pnpm", ["exec", "expo", "start", "--port", `${port}`], {
  cwd: "device",
  output,
});

process.on("SIGINT", () => {});

let status = 1;

try {
  await waitFor(isBackendUp, "the device backend", START_TIMEOUT);
  await waitFor(isMetroRunning(port), "Metro", START_TIMEOUT);

  if (
    run("xcrun", ["simctl", "openurl", "booted", `exp://127.0.0.1:${port}`]) ===
    0
  ) {
    const reports = await waitFor(
      readReports,
      "the device's reports",
      REPORT_TIMEOUT,
    );

    for (const report of reports) {
      console.log(getLine(report));
    }

    if (
      reports.length > 0 &&
      reports.every((report) => report.status === "passed")
    ) {
      status = 0;
    }
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  console.error(`Metro's output is in ${log.pathname}.`);
} finally {
  stop(metro);
  stop(backend);
}

process.exit(status);
