// Checks every package the way a consumer receives it: the tarball pnpm packs,
// linted by publint, installed into a throwaway consumer beside the peers the
// workspace pins, typechecked through every entry point under Bundler and
// NodeNext, and run under plain Node: the conformance suite from the
// published testing entry, which needs no test runner, and a write carried
// end to end. Every problem is reported before it fails, and the release
// artifacts are staged only when there is none.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { inspect } from "node:util";
import { publint } from "publint";
import { formatMessage } from "publint/utils";
import ts from "typescript";

const workspace = fileURLToPath(new URL("..", import.meta.url));
const release = path.join(workspace, ".artifacts", "release");
const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));
const rootManifest = readJson(path.join(workspace, "package.json"));

const CORE = "@priemskiyyy/porter";

// TypeScript 5.7 is the oldest version whose `Uint8Array<ArrayBuffer>` the
// declarations use; 5.9 changed what a typed array may be handed to a Blob.
const COMPILERS = {
  "typescript-5-7": "npm:typescript@5.7.3",
  "typescript-5-9": "npm:typescript@5.9.3",
  "typescript-6-0": "npm:typescript@6.0.3",
};

// TypeScript 7 has no compiler to import, so its own command line runs it.
const NATIVE_COMPILER = {
  name: "typescript-7-1",
  specifier: "npm:typescript@7.1.2",
};

// Most applications leave exactOptionalPropertyTypes off, and it changes what a type accepts.
const EXACTNESS = [true, false];

const PACKED = ["README.md", "LICENSE", "package.json"];

const packages = ["packages", "packages/adapters"]
  .flatMap((group) =>
    readdirSync(path.join(workspace, group)).map((directory) => ({
      group,
      directory,
      root: path.join(workspace, group, directory),
    })),
  )
  .flatMap((entry) => {
    const file = path.join(entry.root, "package.json");

    if (!existsSync(file)) {
      return [];
    }

    const manifest = readJson(file);

    if (manifest.private === true) {
      return [];
    }

    return [{ ...entry, manifest }];
  });

const getSpecifier = (name, subpath) => {
  if (subpath === ".") {
    return name;
  }

  return `${name}/${subpath.slice("./".length)}`;
};

const toProblems = (name, checks) =>
  checks.flatMap(([failed, message]) => {
    if (!failed) {
      return [];
    }

    return [`${name} ${message}`];
  });

const run = (command, args, cwd) =>
  spawnSync(command, args, { cwd, encoding: "utf8" });

const runOrThrow = (command, args, cwd) => {
  const result = run(command, args, cwd);

  if (result.status !== 0) {
    throw new Error(
      `${command} ${args.join(" ")} failed in ${cwd}:\n${result.stdout}${result.stderr}`,
    );
  }

  return result.stdout;
};

// Every entry is types, then import, then default, with import and default on
// the same ESM file, because React Native consumers run Jest, which needs a
// condition it can resolve. The Svelte binding adds the `svelte` condition its
// tooling resolves first.
const getExportsProblems = ({ manifest }) =>
  Object.entries(manifest.exports ?? {}).flatMap(([subpath, target]) => {
    const conditions = Object.keys(target).join(",");

    return toProblems(manifest.name, [
      [
        conditions !== "types,import,default" &&
          conditions !== "types,svelte,import,default",
        `exports ${subpath} as ${Object.keys(target).join(", ")}, not types, import, default`,
      ],
      [
        target.import !== target.default ||
          (target.svelte !== undefined && target.svelte !== target.import),
        `exports ${subpath} with its conditions on different files`,
      ],
      [
        target.import?.endsWith(".js") !== true ||
          target.types?.endsWith(".d.ts") !== true,
        `exports ${subpath} from ${target.import} and ${target.types}, not an ESM file and its declarations`,
      ],
    ]);
  });

// The runtime names an entry promises: its source's value exports.
const getSurface = (packageRoot, target) => {
  const source = path.join(
    packageRoot,
    target.import.replace(/^\.\/dist\//, "src/").replace(/\.js$/, ".ts"),
  );

  const code = readFileSync(source, "utf8");

  // A wrapper entry declares its one export instead of re-exporting it.
  const declared = [
    ...code.matchAll(/^export (?:const|class|function) (\w+)/gm),
  ].map(([, name]) => name);

  const reexported = [...code.matchAll(/^export \{ ([^}]+) \} from/gm)].flatMap(
    ([, names]) =>
      names.split(",").map((name) =>
        name
          .trim()
          .split(/\s+as\s+/)
          .at(-1),
      ),
  );

  return [...declared, ...reexported].sort();
};

// The devtools bundle carries solid-js, whose licence asks for its notice in every copy.
const NOTICE = "THIRD-PARTY-NOTICES.md";
const NOTICE_PACKAGES = ["@priemskiyyy/porter-devtools"];

// The React entries a Server Component would otherwise import as server code.
const CLIENT_ENTRIES = {
  "@priemskiyyy/porter-react": ["dist/index.js"],
  "@priemskiyyy/porter-devtools": ["dist/react.js"],
};

const getDirectiveProblems = ({ manifest }, directory) =>
  (CLIENT_ENTRIES[manifest.name] ?? []).flatMap((file) =>
    toProblems(manifest.name, [
      [
        !readFileSync(path.join(directory, file), "utf8").startsWith(
          '"use client";',
        ),
        `${file} does not begin with "use client"`,
      ],
    ]),
  );

const getTarballProblems = ({ manifest }, files) => {
  const packed = new Set(files);
  const notices = manifest.files?.includes(NOTICE) ? [NOTICE] : [];

  // Named one by one in `files`, so nothing else of the folder travels along.
  const skills = (manifest.files ?? [])
    .filter((entry) => entry.startsWith("skills/"))
    .map((entry) => `${entry}/SKILL.md`);

  const targets = Object.values(manifest.exports ?? {}).flatMap((target) =>
    Object.values(target).map((file) => file.replace(/^\.\//, "")),
  );

  return toProblems(manifest.name, [
    ...PACKED.map((file) => [!packed.has(file), `packs no ${file}`]),
    [
      NOTICE_PACKAGES.includes(manifest.name) && !packed.has(NOTICE),
      `packs no ${NOTICE}, though its bundle carries third-party code`,
    ],
    ...skills.map((file) => [!packed.has(file), `packs no ${file}`]),
    ...targets.map((target) => [
      !packed.has(target),
      `packs no ${target}, which its exports point at`,
    ]),
    ...files.map((file) => [
      !PACKED.includes(file) &&
        !notices.includes(file) &&
        !skills.includes(file) &&
        !file.startsWith("dist/"),
      `packs ${file}, which is for this repository only`,
    ]),
    ...files.map((file) => [
      /\.(test|fixture|contracts)\./.test(file),
      `packs ${file}, a test file`,
    ]),
  ]);
};

const getPublintProblems = async ({ manifest }, tarball) => {
  const bytes = readFileSync(tarball);

  const { messages, pkg } = await publint({
    pack: {
      tarball: bytes.buffer.slice(
        bytes.byteOffset,
        bytes.byteOffset + bytes.byteLength,
      ),
    },
    strict: true,
  });

  return messages.map(
    (message) =>
      `${manifest.name} fails publint (${message.type}): ${formatMessage(message, pkg, { color: false }) ?? message.code}`,
  );
};

const listFiles = (directory) =>
  readdirSync(directory, { recursive: true, withFileTypes: true }).flatMap(
    (entry) => {
      if (!entry.isFile()) {
        return [];
      }

      return [path.join(entry.parentPath, entry.name)];
    },
  );

// The scanner skips comments, so a JSDoc example that imports an SDK is not an import.
const getImportSpecifiers = (file) => {
  const { importedFiles } = ts.preProcessFile(
    readFileSync(file, "utf8"),
    true,
    true,
  );

  return importedFiles.map(({ fileName }) => fileName);
};

// A published file imports only its own files, the core and the peers it
// declares, and an adapter never its provider: the application passes the SDK
// as `sdk`, so the optional peer is only the version it was verified against.
// The devtools' optional peers are the frameworks its wrappers run in.
const getImportProblems = ({ group, manifest }, installed) => {
  const providers = new Set(
    Object.entries(manifest.peerDependenciesMeta ?? {}).flatMap(
      ([name, meta]) => {
        if (meta.optional !== true || group !== "packages/adapters") {
          return [];
        }

        return [name];
      },
    ),
  );

  const allowed = new Set(Object.keys(manifest.peerDependencies ?? {}));

  return listFiles(path.join(installed, "dist")).flatMap((file) => {
    if (!/\.(js|d\.ts)$/.test(file)) {
      return [];
    }

    const shown = path.relative(installed, file);

    return getImportSpecifiers(file).flatMap((specifier) => {
      if (specifier.startsWith(".")) {
        return [];
      }

      if (specifier.startsWith("src/")) {
        return [
          `${manifest.name} ${shown} imports ${specifier}, an alias of its sources`,
        ];
      }

      const name = specifier.startsWith("@")
        ? specifier.split("/").slice(0, 2).join("/")
        : (specifier.split("/")[0] ?? specifier);

      if (providers.has(name) && file.endsWith(".js")) {
        return [
          `${manifest.name} ${shown} imports its provider ${name} at runtime`,
        ];
      }

      if (name === manifest.name || allowed.has(name)) {
        return [];
      }

      if (specifier.startsWith("node:")) {
        return [];
      }

      return [
        `${manifest.name} ${shown} imports ${specifier}, which it does not declare`,
      ];
    });
  });
};

// svelte-package emits one declaration file per source instead of a bundle,
// so a Svelte entry's examples live in the files it re-exports.
const getDeclarations = (installed, target) => {
  if (target.svelte === undefined) {
    return readFileSync(path.join(installed, target.types), "utf8");
  }

  return listFiles(path.join(installed, "dist"))
    .filter((file) => file.endsWith(".d.ts"))
    .map((file) => readFileSync(file, "utf8"))
    .join("\n");
};

const getBundleProblems = ({ manifest }, installed) =>
  Object.entries(manifest.exports ?? {}).flatMap(([subpath, target]) => {
    const code = readFileSync(path.join(installed, target.import), "utf8");
    const declarations = getDeclarations(installed, target);

    return toProblems(manifest.name, [
      [
        /export\s+default\b|as\s+default\s*[,}]/.test(code),
        `exports a default from ${subpath}`,
      ],
      [
        !declarations.includes("@example"),
        `declarations for ${subpath} lost their examples`,
      ],
    ]);
  });

// Node's own resolution from a package's directory, as its imports resolve.
const getResolvedCore = (from) =>
  realpathSync(createRequire(path.join(from, "package.json")).resolve(CORE));

const formatDiagnostic = (compiler, diagnostic, cwd) => {
  const message = compiler.flattenDiagnosticMessageText(
    diagnostic.messageText,
    "\n",
  );

  if (diagnostic.file === undefined || diagnostic.start === undefined) {
    return message;
  }

  const { line } = diagnostic.file.getLineAndCharacterOfPosition(
    diagnostic.start,
  );

  return `${path.relative(cwd, diagnostic.file.fileName)}:${line + 1}: ${message}`;
};

// The consumer's own files and the packages' emitted declarations, at a
// consumer's strictest settings, without reporting the whole of React's.
const getTypecheckProblems = (
  { ts: compiler, label },
  consumer,
  rootNames,
  installed,
  { mode, isExact },
) => {
  const program = compiler.createProgram({
    rootNames,
    options: {
      strict: true,
      exactOptionalPropertyTypes: isExact,
      noUncheckedIndexedAccess: true,
      noEmit: true,
      skipLibCheck: false,
      target: compiler.ScriptTarget.ES2022,
      lib: ["lib.es2022.d.ts", "lib.dom.d.ts"],
      types: [],
      module:
        mode === "Bundler"
          ? compiler.ModuleKind.ESNext
          : compiler.ModuleKind.NodeNext,
      moduleResolution:
        mode === "Bundler"
          ? compiler.ModuleResolutionKind.Bundler
          : compiler.ModuleResolutionKind.NodeNext,
    },
  });

  const owned = (file) =>
    rootNames.includes(file.fileName) ||
    installed.some((directory) =>
      realpathSync(file.fileName).startsWith(directory),
    );

  return compiler
    .getPreEmitDiagnostics(program)
    .filter(
      (diagnostic) => diagnostic.file === undefined || owned(diagnostic.file),
    )
    .map(
      (diagnostic) =>
        `A consumer under ${mode} with TypeScript ${label} and exactOptionalPropertyTypes ${isExact} fails to typecheck: ${formatDiagnostic(compiler, diagnostic, consumer)}`,
    );
};

const getNativeTypecheckProblems = (consumer, files, { mode, isExact }) => {
  const result = run(
    process.execPath,
    [
      `node_modules/${NATIVE_COMPILER.name}/bin/tsc`,
      "--strict",
      "--exactOptionalPropertyTypes",
      isExact.toString(),
      "--noUncheckedIndexedAccess",
      "--noEmit",
      "--skipLibCheck",
      "false",
      "--target",
      "ES2022",
      "--lib",
      "ES2022,DOM",
      "--module",
      mode === "Bundler" ? "ESNext" : "NodeNext",
      "--moduleResolution",
      mode,
      ...files,
    ],
    consumer,
  );

  return toProblems("The packed packages", [
    [
      result.status !== 0,
      `fail to typecheck under ${mode} with ${NATIVE_COMPILER.specifier} and exactOptionalPropertyTypes ${isExact}:\n${result.stdout}${result.stderr}`,
    ],
  ]);
};

const stageRelease = ({ manifest, tarball }) => {
  const directory = path.join(release, manifest.name);
  const filename = path.basename(tarball);

  const checksum = createHash("sha256")
    .update(readFileSync(tarball))
    .digest("hex");

  mkdirSync(directory, { recursive: true });
  copyFileSync(tarball, path.join(directory, filename));
  writeFileSync(
    path.join(directory, "SHA256SUMS"),
    `${checksum}  ${filename}\n`,
  );
};

const CONTRACTS = `import { Porter, PorterError, source } from "@priemskiyyy/porter";
import type { HttpTransport, PorterDiagnosticEvent, TransferState } from "@priemskiyyy/porter";
import { createMockStorage, createTestClock } from "@priemskiyyy/porter/mock";
import { testStorageAdapter } from "@priemskiyyy/porter/testing";
import { PorterProvider, useDiagnostics, usePorter, useTransfer, useTransfers } from "@priemskiyyy/porter-react";
import { memory } from "@priemskiyyy/porter-memory";
import { http } from "@priemskiyyy/porter-http";
import { xhrTransport } from "@priemskiyyy/porter-xhr";
import { s3 } from "@priemskiyyy/porter-s3";
import { gcs } from "@priemskiyyy/porter-gcs";
import { supabase } from "@priemskiyyy/porter-supabase";
import type { SupabaseStorageLike } from "@priemskiyyy/porter-supabase";
import { firebase } from "@priemskiyyy/porter-firebase";
import type { FirebaseStorageFunctionsLike, FirebaseStorageLike } from "@priemskiyyy/porter-firebase";
import { firebaseReactNative } from "@priemskiyyy/porter-firebase-react-native";
import type { FirebaseStorageModuleLike } from "@priemskiyyy/porter-firebase-react-native";
import { tus } from "@priemskiyyy/porter-tus";
import type { TusLike } from "@priemskiyyy/porter-tus";
import { expoFileSystem, expoTransport } from "@priemskiyyy/porter-expo";
import type { ExpoFileSystemLike } from "@priemskiyyy/porter-expo";
import { blobUtilFileSystem, blobUtilTransport } from "@priemskiyyy/porter-react-native-blob-util";
import type { BlobUtilLike } from "@priemskiyyy/porter-react-native-blob-util";
import { PorterDevtools } from "@priemskiyyy/porter-devtools";
import { opfs } from "@priemskiyyy/porter-opfs";
import { amplify } from "@priemskiyyy/porter-amplify";
import type { AmplifyStorageLike } from "@priemskiyyy/porter-amplify";
import { PorterDevtools as PorterDevtoolsView } from "@priemskiyyy/porter-devtools/react";

declare const Supabase: SupabaseStorageLike;
declare const Firebase: FirebaseStorageFunctionsLike;
declare const firebaseStorage: FirebaseStorageLike;
declare const FirebaseNative: FirebaseStorageModuleLike<{ app: string }>;
declare const Tus: TusLike;
declare const Expo: ExpoFileSystemLike;
declare const BlobUtil: BlobUtilLike;
declare const Amplify: AmplifyStorageLike;
declare const blobTransport: HttpTransport<"blob" | "bytes">;

const expectType = <TCheck extends true>(check: TCheck) => check;

type Equal<TLeft, TRight> =
  (<T>() => T extends TLeft ? 1 : 2) extends <T>() => T extends TRight ? 1 : 2 ? true : false;

const sign = async () => ({ request: { kind: "raw" as const, method: "PUT" as const, url: "https://bucket.example/key", headers: {} } });

export const porter = new Porter({
  storages: {
    drafts: memory(),
    uploads: http({ transport: xhrTransport(), modes: ["create"], prepare: sign }),
    objects: s3({ transport: blobTransport, modes: ["upsert"], sign }),
    resumable: gcs({ transport: blobTransport, modes: ["create"], open: async () => ({ url: "https://storage.example/session" }) }),
    avatars: supabase({ sdk: Supabase, bucket: "avatars" }),
    photos: firebase({ sdk: Firebase, storage: firebaseStorage }),
    nativePhotos: firebaseReactNative({ sdk: FirebaseNative, storage: { app: "default" } }),
    videos: tus({ sdk: Tus, endpoint: "https://tus.example/files/", modes: ["upsert"] }),
    files: expoFileSystem({ sdk: Expo }),
    nativeUploads: http({ transport: expoTransport({ sdk: Expo }), modes: ["upsert"], prepare: sign }),
    bareFiles: blobUtilFileSystem({ sdk: BlobUtil }),
    browserFiles: opfs({ sdk: navigator.storage }),
    amplified: amplify({ sdk: Amplify }),
    bareUploads: http({ transport: blobUtilTransport({ sdk: BlobUtil }), modes: ["upsert"], prepare: sign }),
  },
  clock: createTestClock(),
});

const transfer = porter.storage("drafts").file("note.txt").write(source.bytes(new Uint8Array()), { mode: "create" });

expectType<Equal<ReturnType<typeof transfer.state.get>, TransferState>>(true);

// @ts-expect-error An upload-only storage has no bytes().
porter.storage("uploads").file("cover.jpg").bytes({ size: { maximum: 1 } });

// @ts-expect-error The storage declared create only.
porter.storage("uploads").file("cover.jpg").write(source.bytes(new Uint8Array()), { mode: "upsert" });

// @ts-expect-error No storage has that name.
porter.storage("missing");

porter.diagnostics.events.subscribe((event: PorterDiagnosticEvent) => {
  if (event.type === "attempt-failed") {
    expectType<Equal<typeof event.effect, "none" | "unknown" | "committed">>(true);
  }
});

export const error = new PorterError({ code: "NETWORK" });
export const mocked = createMockStorage();
export const suite = testStorageAdapter;
export const hooks = [PorterProvider, useDiagnostics, usePorter, useTransfer, useTransfers];
export const devtools = new PorterDevtools({ porter });
export const devtoolsView = PorterDevtoolsView;
`;

const getSmoke = (surfaces) => `import assert from "node:assert/strict";

// Named exports only, and exactly the ones each entry promises.
for (const [specifier, names] of Object.entries(${JSON.stringify(surfaces, null, 2)})) {
  const entry = await import(specifier);

  assert.deepEqual(Object.keys(entry).sort(), names, \`\${specifier} exports other names than it promises\`);
}

const { Porter, source } = await import("${CORE}");
const { createMockStorage } = await import("${CORE}/mock");
const { testStorageAdapter } = await import("${CORE}/testing");
const { memory } = await import("@priemskiyyy/porter-memory");

// The conformance suite runs without a test runner.
const { passed } = await testStorageAdapter({
  name: "memory",
  create: () => memory(),
  source: (bytes, hints) => source.bytes(bytes, hints),
  calls: () => 0,
});

assert.ok(passed.length > 0, "The conformance suite must run its checks.");

const { storage, control } = createMockStorage();
const porter = new Porter({ storages: { drafts: memory(), mocked: storage } });

// Constructing a Porter and a file reference calls nothing.
porter.storage("mocked").file("note.txt");
assert.deepEqual(control.calls(), [], "Constructing must call no adapter.");

const transfer = porter
  .storage("drafts")
  .file("note.txt")
  .write(source.bytes(new TextEncoder().encode("Hello")), { mode: "create" });

assert.equal(transfer.state.get().status, "queued", "A write must return before it starts.");

const outcome = await transfer.result;

assert.equal(outcome.status, "succeeded");
assert.equal(outcome.effect, "committed");

const answer = await porter.storage("drafts").file("note.txt").text({ size: { maximum: 1_024 } });

assert.deepEqual(answer, { status: "found", value: "Hello" });
porter.dispose();
assert.equal(porter.diagnostics.get().state, "disposed");
console.log(\`A write traveled end to end, and the conformance suite passed \${passed.length} checks, under plain Node.\`);
`;

const problems = packages.flatMap(getExportsProblems);
const temporary = mkdtempSync(path.join(tmpdir(), "porter-packages-"));
const tarballs = path.join(temporary, "tarballs");
const consumer = path.join(temporary, "consumer");

mkdirSync(tarballs);
mkdirSync(consumer);

try {
  process.stdout.write(`Packing ${packages.length} packages...\n`);

  const packed = packages.map((entry) => {
    const output = runOrThrow(
      "pnpm",
      ["pack", "--pack-destination", tarballs, "--json"],
      entry.root,
    );

    const { filename, files } = JSON.parse(output.slice(output.indexOf("{")));

    return {
      ...entry,
      tarball: filename,
      files: files.map((file) => file.path),
    };
  });

  for (const entry of packed) {
    problems.push(
      ...getTarballProblems(entry, entry.files),
      ...(await getPublintProblems(entry, entry.tarball)),
    );
  }

  // Peers resolve only to what the consumer lists, as an application's do.
  // The sources' optional SDKs stay out, so the install proves no source
  // needs its provider installed.
  const pinned = (name) => rootManifest.devDependencies[name];

  writeFileSync(
    path.join(consumer, "package.json"),
    `${JSON.stringify(
      {
        name: "porter-consumer",
        private: true,
        type: "module",
        dependencies: {
          ...Object.fromEntries(
            packed.map(({ manifest, tarball }) => [
              manifest.name,
              `file:${tarball}`,
            ]),
          ),
          ...COMPILERS,
          [NATIVE_COMPILER.name]: NATIVE_COMPILER.specifier,
          react: pinned("react"),
          "@types/react": pinned("@types/react"),
          "solid-js": pinned("solid-js"),
          svelte: pinned("svelte"),
          vue: pinned("vue"),
        },
      },
      null,
      2,
    )}\n`,
  );

  process.stdout.write(
    "Installing the packed packages in an isolated consumer...\n",
  );
  runOrThrow(
    "pnpm",
    [
      "install",
      "--prefer-offline",
      "--ignore-workspace",
      "--ignore-scripts",
      "--config.auto-install-peers=false",
    ],
    consumer,
  );

  process.stdout.write("Checking the installed files...\n");

  const installed = new Map(
    packed.map(({ manifest }) => [
      manifest.name,
      realpathSync(path.join(consumer, "node_modules", manifest.name)),
    ]),
  );

  const core = getResolvedCore(consumer);

  for (const entry of packed) {
    const directory = installed.get(entry.manifest.name);

    problems.push(
      ...getImportProblems(entry, directory),
      ...getDirectiveProblems(entry, directory),
      ...getBundleProblems(entry, directory),
      // Exactly one copy of the core, however many packages build on it.
      ...toProblems(entry.manifest.name, [
        [
          entry.manifest.name !== CORE && getResolvedCore(directory) !== core,
          `resolves ${CORE} to a second copy`,
        ],
      ]),
    );
  }

  writeFileSync(path.join(consumer, "contracts.ts"), CONTRACTS);

  const entries = packed.flatMap(({ manifest }) =>
    Object.keys(manifest.exports ?? {}).map((subpath) =>
      getSpecifier(manifest.name, subpath),
    ),
  );

  writeFileSync(
    path.join(consumer, "entries.ts"),
    `${entries.map((specifier, index) => `import * as entry${index} from ${JSON.stringify(specifier)};`).join("\n")}\n\nexport const entries = [${entries.map((_specifier, index) => `entry${index}`).join(", ")}];\n`,
  );

  process.stdout.write(
    "Typechecking every entry point as a consumer, under Bundler and NodeNext...\n",
  );

  const rootNames = ["contracts.ts", "entries.ts"].map((file) =>
    path.join(consumer, file),
  );

  // The oldest compiler the packages support, the newest ones, and the
  // workspace's own: a declaration that one accepts and another refuses ships
  // as a broken install for whoever uses it.
  const consumerRequire = createRequire(path.join(consumer, "package.json"));

  const compilers = [
    { label: `${ts.version} (the workspace's)`, ts },
    ...Object.keys(COMPILERS).map((name) => ({
      label: COMPILERS[name].slice("npm:typescript@".length),
      ts: consumerRequire(name),
    })),
  ];

  process.stdout.write(
    `Typechecking with TypeScript ${compilers.map(({ label }) => label).join(", ")}, ${NATIVE_COMPILER.specifier.slice("npm:typescript@".length)}...\n`,
  );

  const settings = ["Bundler", "NodeNext"].flatMap((mode) =>
    EXACTNESS.map((isExact) => ({ mode, isExact })),
  );

  for (const setting of settings) {
    for (const compiler of compilers) {
      problems.push(
        ...getTypecheckProblems(
          compiler,
          consumer,
          rootNames,
          [...installed.values()],
          setting,
        ),
      );
    }

    problems.push(
      ...getNativeTypecheckProblems(
        consumer,
        ["contracts.ts", "entries.ts"],
        setting,
      ),
    );
  }

  // Plain Node cannot import a .svelte component, so the Svelte entries are
  // typechecked only.
  const surfaces = Object.fromEntries(
    packed.flatMap(({ manifest, root }) =>
      Object.entries(manifest.exports ?? {}).flatMap(([subpath, target]) => {
        if (target.svelte !== undefined || subpath === "./svelte") {
          return [];
        }

        return [
          [getSpecifier(manifest.name, subpath), getSurface(root, target)],
        ];
      }),
    ),
  );

  writeFileSync(path.join(consumer, "smoke.mjs"), getSmoke(surfaces));
  process.stdout.write("Running the packed packages under plain Node...\n");

  const smoke = run(process.execPath, ["smoke.mjs"], consumer);

  process.stdout.write(smoke.stdout);
  problems.push(
    ...toProblems("The packed packages", [
      [smoke.status !== 0, `fail under Node:\n${smoke.stderr}`],
    ]),
  );

  if (problems.length === 0) {
    rmSync(release, { recursive: true, force: true });
    packed.forEach(stageRelease);
  }
} catch (error) {
  problems.push(error instanceof Error ? error.message : inspect(error));
} finally {
  rmSync(temporary, { recursive: true, force: true });
}

if (problems.length > 0) {
  process.stderr.write(
    `${problems.join("\n")}\n${problems.length} problem(s) in the packed packages.\n`,
  );
  process.exit(1);
}

process.stdout.write(
  `Verified ${packages.length} packages. Release artifacts are in .artifacts/release.\n`,
);
