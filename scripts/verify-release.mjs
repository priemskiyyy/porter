import assert from "node:assert/strict";
import { appendFileSync, existsSync, readdirSync, readFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const changelog = readFileSync(new URL("CHANGELOG.md", root), "utf8");

const packages = Object.fromEntries(
  ["packages", "packages/adapters"].flatMap((group) =>
    readdirSync(new URL(group, root))
      .filter((directory) =>
        existsSync(new URL(`${group}/${directory}/package.json`, root)),
      )
      .map((directory) => {
        const metadata = JSON.parse(
          readFileSync(
            new URL(`${group}/${directory}/package.json`, root),
            "utf8",
          ),
        );

        return [
          metadata.name,
          { directory: `${group}/${directory}`, metadata },
        ];
      }),
  ),
);

// The tuple of a version, prerelease and build left out.
const getTuple = (version) =>
  version
    .split(/[-+]/)[0]
    .split(".")
    .map((part) => Number.parseInt(part, 10));

const isBefore = (left, right) => {
  for (const [index, part] of left.entries()) {
    if (part !== right[index]) {
      return part < right[index];
    }
  }

  return false;
};

// Every package peers on the Porter packages it builds on as `>=X.Y.Z-0 <U.V.W-0`,
// which admits the prereleases of its lowest version, and the version of
// each must fit the range.
const RANGE = /^>=(\d+\.\d+\.\d+)-0 <(\d+\.\d+\.\d+)-0$/;

const assertPorterPeer = (name, peer, range) => {
  const match = RANGE.exec(range ?? "");

  assert(
    match,
    `${name} must peer on ${peer} as ">=X.Y.Z-0 <U.V.W-0", not ${range}.`,
  );

  const [, floor, ceiling] = match;
  const { version } = packages[peer].metadata;
  const tuple = getTuple(version);

  assert(
    !isBefore(tuple, getTuple(floor)) && isBefore(tuple, getTuple(ceiling)),
    `${name} peers on ${peer} ${range}, which excludes its version ${version}.`,
  );
  assert(
    !version.includes("-") || version.startsWith(`${floor}-`),
    `A prerelease ${version} of ${peer} only satisfies a range whose floor is ${floor}-0.`,
  );
};

const assertPorterPeers = (name, peerDependencies = {}) => {
  for (const [peer, range] of Object.entries(peerDependencies)) {
    if (packages[peer] !== undefined) {
      assertPorterPeer(name, peer, range);
    }
  }
};

const tag = process.env.RELEASE_TAG;

// A release tag names its package: `<name>-v<version>`. The version always
// starts with a digit, so a name ending in `-v...` is not mistaken for one.
const fromTag =
  tag === undefined
    ? []
    : [
        Object.keys(packages).find(
          (name) => name.split("/").at(-1) === tag.replace(/-v\d[\w.+-]*$/, ""),
        ) ?? tag,
      ];

const selected = [...process.argv.slice(2), ...fromTag];
const names = selected.length === 0 ? Object.keys(packages) : selected;

for (const name of names) {
  const configuration = packages[name];

  assert(configuration, `Unknown release package: ${name}`);

  const { metadata, directory } = configuration;

  assert.equal(metadata.license, "MIT");
  assert.equal(
    metadata.repository.url,
    "git+https://github.com/priemskiyyy/porter.git",
  );
  assert.equal(metadata.repository.directory, directory);
  assert.equal(
    metadata.bugs.url,
    "https://github.com/priemskiyyy/porter/issues",
  );
  assert.equal(metadata.publishConfig.access, "public");
  assert.equal(
    metadata.sideEffects,
    false,
    `${name} must be side-effect free.`,
  );
  assert.match(metadata.version, /^\d+\.\d+\.\d+(?:-[\w.-]+)?$/);
  assert.equal(
    metadata.dependencies,
    undefined,
    `${name} must have no dependencies: the core is a peer, and so is every SDK.`,
  );

  assertPorterPeers(name, metadata.peerDependencies);

  assert(
    name === "@priemskiyyy/porter" ||
      metadata.peerDependencies?.["@priemskiyyy/porter"] !== undefined,
    `${name} must peer on @priemskiyyy/porter.`,
  );

  const entry = changelog
    .split("\n")
    .find((line) => line.startsWith(`## ${name} ${metadata.version} - `));

  assert(entry, `${name} ${metadata.version} needs a changelog entry.`);

  if (tag !== undefined) {
    // An `Unreleased` heading, or anything else that is not a date, blocks the
    // publish rather than shipping a version nobody dated.
    assert.match(
      entry,
      / - \d{4}-\d{2}-\d{2}$/,
      "Date the changelog entry before publishing a release.",
    );
    assert.equal(
      tag,
      `${name.split("/").at(-1)}-v${metadata.version}`,
      "Release tag must match the package version.",
    );
  }

  const prerelease = process.env.RELEASE_PRERELEASE;

  if (prerelease !== undefined) {
    assert.equal(
      prerelease,
      metadata.version.includes("-") ? "true" : "false",
      "The GitHub prerelease flag must match the package version suffix.",
    );
  }

  if (process.env.GITHUB_OUTPUT !== undefined && tag !== undefined) {
    appendFileSync(process.env.GITHUB_OUTPUT, `package=${name}\n`);
  }

  console.log(`Release metadata is valid for ${name} ${metadata.version}.`);
}
