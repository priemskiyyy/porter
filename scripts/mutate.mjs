import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { clearTimeout, setTimeout } from "node:timers";
import { mutants } from "./mutants.mjs";
import { workspace } from "./packages.mjs";

// `pnpm test:mutation gcs` runs only the mistakes that say so, or that are in a file with that name.
const [, , wanted = ""] = process.argv;

// How long all tests of a package may take before any mistake is planted, also on a slow machine.
const BASELINE_PATIENCE = 300_000;

// Tests that hang on a mistake have noticed it. On a slow machine a run is slow without hanging, so the first run of its package says what is too long.
const getPatience = (took) => Math.max(60_000, took * 3);

for (const { file, find, describes } of mutants) {
  const places =
    readFileSync(path.join(workspace, file), "utf8").split(find).length - 1;

  if (places !== 1) {
    console.error(
      `"${describes}" fits ${places} places in ${file}. It has to fit one:\n${find}`,
    );
    process.exit(1);
  }
}

// Vitest writes its report into one file for all runs unless it is told otherwise.
const reports = mkdtempSync(path.join(tmpdir(), "porter-mutants-"));

const running = new Set();

// Each run is a process group of its own, so one that hangs would outlive this script.
process.on("exit", () => {
  for (const pid of running) {
    process.kill(-pid, "SIGKILL");
  }

  rmSync(reports, { recursive: true, force: true });
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => process.exit(1));
}

// Vitest says it so for a test and for a hook.
const OUT_OF_TIME = /(?:Test|Hook) timed out in \d+ms/;

const readFailures = (report) => {
  try {
    return JSON.parse(readFileSync(report, "utf8")).testResults.flatMap(
      ({ assertionResults }) =>
        assertionResults
          .filter(({ status }) => status === "failed")
          .map(({ fullName, failureMessages }) => ({
            // The first line says what was expected, and the rest is the way there.
            said: `${fullName} (${(failureMessages[0] ?? "").split("\n")[0]})`,
            isOutOfTime: failureMessages.every((message) =>
              OUT_OF_TIME.test(message),
            ),
          })),
    );
  } catch {
    return null;
  }
};

// The bindings have a second project for their server render.
const BINDINGS = ["react", "vue", "solid", "svelte"];

// A mistake runs the tests of the package it is in.
const getProjects = (file) => {
  const [root, group, adapter] = file.split("/");

  if (root === "examples") {
    return [`example-${group}`];
  }

  if (group === "adapters") {
    return [adapter];
  }

  return BINDINGS.includes(group) ? [group, `${group}-ssr`] : [group];
};

const getProject = (file) => getProjects(file).join(",");

const run = (project, number, patience) =>
  new Promise((resolve) => {
    const report = path.join(reports, `${project}-${number}.json`);

    const child = spawn(
      "node_modules/.bin/vitest",
      [
        "run",
        "--config",
        "scripts/mutate.config.mjs",
        ...project.split(",").flatMap((name) => ["--project", name]),
        "--reporter",
        "json",
        "--outputFile",
        report,
        // What a random story notices today, it can miss tomorrow. A mistake counts only when a fixed test sees it.
        // And the laws play thousands of stories, so a fixed test of its own is quicker and says more.
        "--exclude",
        "**/laws/**",
        // One red test has noticed it.
        "--bail",
        "1",
        // Four runs share the machine, and the 5 seconds of Vitest are for one.
        "--testTimeout",
        "30000",
        "--maxWorkers",
        "1",
      ],
      {
        cwd: workspace,
        env: { ...process.env, PORTER_MUTANT: number },
        stdio: "ignore",
        detached: true,
      },
    );

    running.add(child.pid);

    const started = performance.now();
    let hangs = false;

    const timer = setTimeout(() => {
      hangs = true;
      process.kill(-child.pid, "SIGKILL");
    }, patience);

    child.on("close", (code) => {
      clearTimeout(timer);
      running.delete(child.pid);
      resolve({
        code,
        hangs,
        took: performance.now() - started,
        failed: readFailures(report),
      });
    });
  });

const waiting = [...mutants.entries()].filter(([, { file, describes }]) =>
  `${file}: ${describes}`.includes(wanted),
);

const count = waiting.length;

const projects = [...new Set(waiting.map(([, { file }]) => getProject(file)))];

// All at once they starve each other, and a test with a short limit turns red without any mistake.
const runAll = async (items, task) => {
  const queue = [...items.entries()];
  const answers = [];

  const drain = async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const [index, item] = next;

      answers[index] = await task(item);
    }
  };

  await Promise.all(Array.from({ length: availableParallelism() }, drain));

  return answers;
};

const baselines = await runAll(projects, (project) =>
  run(project, undefined, BASELINE_PATIENCE),
);

const describeProblem = ({ code, hangs, failed }) => {
  if (hangs) {
    return `too slow, not done after ${BASELINE_PATIENCE / 1000} seconds`;
  }

  if (failed === null) {
    return `no report, Vitest ended with ${code}`;
  }

  if (failed.length > 0) {
    return `red: ${failed.map(({ said }) => said).join(", ")}`;
  }

  return code === 0 ? null : `Vitest ended with ${code}, and no test is red`;
};

const problems = projects.flatMap((project, index) => {
  const problem = describeProblem(baselines[index]);

  return problem === null ? [] : [`${project}: ${problem}`];
});

if (problems.length > 0) {
  console.error(
    `Before any mistake is planted:\n  ${problems.join("\n  ")}\nA mutation run against them proves nothing. Without \`pnpm build\` the bindings are always red.`,
  );
  process.exit(1);
}

const patiences = new Map(
  projects.map((project, index) => [
    project,
    getPatience(baselines[index].took),
  ]),
);

console.log(`Baseline green. Planting ${count} mistakes.\n`);

// "SLOW" says nothing yet: the mistake may have made a test wait for ever, or the machine was busy.
const plant = async ([number, { file }]) => {
  const project = getProject(file);
  const patience = patiences.get(project);
  const { hangs, failed } = await run(project, `${number}`, patience);

  if (hangs) {
    return "SLOW";
  }

  // A run also fails when the mistake does not compile, and then no test has noticed it.
  if (failed === null || failed.length === 0) {
    return "SURVIVED";
  }

  return failed.every(({ isOutOfTime }) => isOutOfTime) ? "SLOW" : "CAUGHT";
};

const survivors = [];
const hanging = [];
const slow = [];

await runAll(waiting, async (mutant) => {
  const [, { describes }] = mutant;
  const answer = await plant(mutant);

  if (answer === "SLOW") {
    slow.push(mutant);

    return;
  }

  if (answer === "CAUGHT") {
    console.log(`caught   ${describes}`);

    return;
  }

  survivors.push(describes);
  console.log(`SURVIVED ${describes}`);
});

// Alone on the machine, what is still too slow does not end because of the mistake.
for (const mutant of slow) {
  const [, { describes }] = mutant;
  const answer = await plant(mutant);

  if (answer === "SURVIVED") {
    survivors.push(describes);
    console.log(`SURVIVED ${describes}`);

    continue;
  }

  if (answer === "SLOW") {
    hanging.push(describes);
    console.log(`HANGS    ${describes}`);

    continue;
  }

  console.log(
    `caught   ${describes} (alone, after it was too slow beside others)`,
  );
}

console.log(
  `\n${count - survivors.length - hanging.length} of ${count} mutants caught.`,
);

// A time-out says that something is wrong and not what, and a busy machine says the same.
if (hanging.length > 0) {
  console.error(
    `\nNoticed only by a test that never ends. Give each a test that fails with an assertion:\n  ${hanging.join("\n  ")}`,
  );
  process.exitCode = 1;
}

if (survivors.length > 0) {
  console.error(
    `\nSurvivors, each a missing test or dead code:\n  ${survivors.join("\n  ")}`,
  );
  process.exit(1);
}
