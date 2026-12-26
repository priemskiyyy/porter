import assert from "node:assert/strict";
import { ESLint } from "eslint";

// A lint rule is trusted only once a probe proves it fires where the rule
// applies and stays quiet where the code is allowed.
const eslint = new ESLint();

const CORE_FILE = "packages/core/src/utils/lint-probe.ts";
const ADAPTER_FILE = "packages/adapters/memory/src/utils/lint-probe.ts";
const BINDING_FILE = "packages/react/src/hooks/lint-probe.ts";

const relativeImports = [
  ['import { value } from "./value";', "no-restricted-syntax"],
  ['import type { Value } from "../types";', "no-restricted-syntax"],
  ['const value = import("./value");', "no-restricted-syntax"],
  ['type Value = import("../value").Value;', "no-restricted-syntax"],
];

const syntax = [
  [
    "const value = 1 as number;",
    "@typescript-eslint/consistent-type-assertions",
  ],
  ["const value = [1] as const;", "no-restricted-syntax"],
  [
    "// eslint-disable-next-line no-restricted-syntax\nconst value = [1] as const;",
    "no-restricted-syntax",
  ],
  ["/* eslint-disable */\nconst value = [1] as const;", "no-restricted-syntax"],
  ["const value = <number>1;", "no-restricted-syntax"],
  ["const value: string | null = null; value!;", "no-restricted-syntax"],
  ["const value: unknown = 1;", "no-restricted-syntax"],
  ["type Value = Record<string, unknown>;", "no-restricted-syntax"],
  ["enum State { Ready }", "no-restricted-syntax"],
  ["switch (1) { default: break; }", "no-restricted-syntax"],
  ["void Promise.resolve();", "no-restricted-syntax"],
  ["let value; value ??= 1;", "no-restricted-syntax"],
  ["let value = 0; value ||= 1;", "no-restricted-syntax"],
  ["let value = 0; value &&= 1;", "no-restricted-syntax"],
  ["type Value = { readonly key: string };", "no-restricted-syntax"],
  ["type Value = { readonly [key: string]: string };", "no-restricted-syntax"],
  ["class Value { readonly key = 1; }", "no-restricted-syntax"],
  [
    "class Value { constructor(readonly key: string) {} }",
    "no-restricted-syntax",
  ],
  [
    "type Value<T> = { readonly [K in keyof T]: T[K] };",
    "no-restricted-syntax",
  ],
  ["type Value = readonly string[];", "no-restricted-syntax"],
  ["type Value = Readonly<{ key: string }>;", "no-restricted-syntax"],
  ["type Value = ReadonlyArray<string>;", "no-restricted-syntax"],
  ["type Value = ReadonlyMap<string, number>;", "no-restricted-syntax"],
  ["type Value = ReadonlySet<string>;", "no-restricted-syntax"],
  ["type Value = DeepReadonly<{ key: string }>;", "no-restricted-syntax"],
  [
    "const values = [1, 2].filter((value) => value > 1).map((value) => value * 2);",
    "no-restricted-syntax",
  ],
  [
    "const values = [1, 2].map((value) => value * 2).filter((value) => value > 2);",
    "no-restricted-syntax",
  ],
  [
    "function value(flag: boolean) {\n  return flag ? 1 : 2;\n}",
    "no-restricted-syntax",
  ],
  ["const value = (flag: boolean) => (flag ? 1 : 2);", "no-restricted-syntax"],
  ["new AbortController().signal.throwIfAborted();", "no-restricted-syntax"],
  ["const signal = AbortSignal.timeout(1_000);", "no-restricted-syntax"],
  ["const signal = AbortSignal.any([]);", "no-restricted-syntax"],
  ["const signal = AbortSignal.abort();", "no-restricted-syntax"],
  [
    "const read = (signal: AbortSignal) => signal.reason;",
    "no-restricted-syntax",
  ],
  [
    "const read = (context: { signal: AbortSignal }) => context.signal.reason;",
    "no-restricted-syntax",
  ],
  ["const copy = structuredClone({ key: 1 });", "no-restricted-syntax"],
  ["const sorted = [2, 1].toSorted();", "no-restricted-syntax"],
  ["const groups = Object.groupBy([1], () => 'key');", "no-restricted-syntax"],
  ['const count = Number("1");', "no-restricted-syntax"],
  ["const text = String(1);", "no-restricted-syntax"],
  ["const flag = Boolean(1);", "no-restricted-syntax"],
  ['const text = new String("a");', "no-restricted-syntax"],
  ["const big = BigInt(1);", "no-restricted-syntax"],
  ["const boxed = Object(1);", "no-restricted-syntax"],
  ['const counts = ["1"].map(Number);', "no-restricted-syntax"],
  ["const kept = [0, 1].filter(Boolean);", "no-restricted-syntax"],
  ["const text = String(1);", "no-restricted-syntax", "scripts/lint-probe.mjs"],
  [
    "const text = String(1);",
    "no-restricted-syntax",
    "integration/backend/lint-probe.ts",
  ],
  [
    "const text = String(1);",
    "no-restricted-syntax",
    "device/src/lint-probe.ts",
  ],
  [
    "interface Value { key: string }",
    "@typescript-eslint/consistent-type-definitions",
  ],
  ["const value: any = 1;", "@typescript-eslint/no-explicit-any"],
  [
    'import { Value } from "src/value";\n\ntype Copy = Value;',
    "@typescript-eslint/consistent-type-imports",
  ],
  ["if (true) console.log(1);", "curly"],
  [
    "function value(flag) { if (flag) { return 1; } else { return 2; } }",
    "no-else-return",
  ],
  [
    "function value(flag) {\n  if (flag === 1) {\n    return 1;\n  } else if (flag === 2) {\n    return 2;\n  }\n\n  return 3;\n}",
    "no-else-return",
  ],
  [
    "function value() {\n  console.log(1);\n  const next = 1;\n\n  return next;\n}",
    "padding-line-between-statements",
  ],
  [
    "function value() {\n  const next = 1;\n  console.log(next);\n}",
    "padding-line-between-statements",
  ],
  [
    "function value() {\n  let next = 1;\n  next += 1;\n\n  return next;\n}",
    "padding-line-between-statements",
  ],
  [
    "function value() {\n  const first = {\n    key: 1,\n  };\n  const second = first;\n\n  return second;\n}",
    "padding-line-between-statements",
  ],
  [
    "function value(flag) {\n  console.log(flag);\n  if (flag) {\n    console.log(1);\n  }\n}",
    "padding-line-between-statements",
  ],
  [
    "function value(flag) {\n  if (flag) {\n    console.log(1);\n  }\n  console.log(flag);\n}",
    "padding-line-between-statements",
  ],
  [
    "function value() {\n  console.log(1);\n  return 1;\n}",
    "padding-line-between-statements",
  ],
];

// TSX reads an angle-bracket assertion as JSX, so that one probe stays out of the sweep.
const tsxProbes = [...relativeImports, ...syntax].flatMap(([code, rule]) => {
  if (code.includes("<number>")) {
    return [];
  }

  return [[code, rule, "examples/react/src/LintProbe.tsx"]];
});

const nonEntryFiles = [
  CORE_FILE,
  "packages/core/src/utils/index.ts",
  "packages/adapters/memory/src/utils/index.ts",
  "packages/react/src/lint-probe.tsx",
];

const reactFiles = [
  "packages/react/src/hooks/useValue.ts",
  "packages/react/src/hooks/useValue.tsx",
  "examples/react/src/useValue.ts",
  "examples/react/src/useValue.tsx",
  "examples/expo/src/useValue.ts",
  "examples/expo/src/useValue.tsx",
];

const fileProbes = [
  [
    'export { value } from "./value";',
    "no-restricted-syntax",
    "packages/core/src/index.ts",
  ],
  [
    'export * from "src/value";',
    "no-restricted-syntax",
    "packages/core/src/index.ts",
  ],
  ...nonEntryFiles.map((filePath) => [
    'export { value } from "src/value";',
    "no-restricted-syntax",
    filePath,
  ]),
  ...["js", "mjs"].map((extension) => [
    "function value() {\n  console.log(1);\n  return 1;\n}",
    "padding-line-between-statements",
    `scripts/lint-probe.${extension}`,
  ]),
  ...reactFiles.map((filePath) => [
    'import { useState } from "react";\n\nexport const useValue = (flag: boolean) => {\n  if (flag) {\n    useState(0);\n  }\n};',
    "react-hooks/rules-of-hooks",
    filePath,
  ]),
  [
    "interface Value { key: string }",
    "@typescript-eslint/consistent-type-definitions",
    "packages/react/src/types/Value.ts",
  ],
  [
    "export type Value = {};",
    "@typescript-eslint/no-empty-object-type",
    "packages/react/src/types/Value.ts",
  ],
  [
    '<script setup lang="ts">\nconst value = 1 as number;\n</script>',
    "@typescript-eslint/consistent-type-assertions",
    "examples/vue/src/LintProbe.vue",
  ],
  [
    '<script lang="ts">\n  const value = [1] as const;\n</script>',
    "no-restricted-syntax",
    "examples/svelte/src/LintProbe.svelte",
  ],
];

const clockProbes = [
  "export const time = Date.now();",
  "export const time = new Date();",
  "export const time = Date();",
  "export const time = performance.now();",
  "export const timer = setTimeout(() => {}, 1);",
  "export const timer = setInterval(() => {}, 1);",
  "export const value = Math.random();",
  "export const draw = Math.random;",
].flatMap((code) =>
  [CORE_FILE, BINDING_FILE, ADAPTER_FILE].map((filePath) => [
    code,
    "no-restricted-syntax",
    filePath,
  ]),
);

const coreGlobalProbes = [
  "export const origin = window.location.origin;",
  "export const title = document.title;",
  "export const agent = navigator.userAgent;",
  "export const request = new XMLHttpRequest();",
  "export const response = fetch('https://example.com');",
  "export const cancel = clearTimeout;",
].map((code) => [code, "no-restricted-globals", CORE_FILE]);

const importProbes = [
  'import { uploadBytesResumable } from "firebase/storage";\n\nexport const upload = uploadBytesResumable;',
  'import { File } from "expo-file-system";\n\nexport const file = File;',
  'import * as tus from "tus-js-client";\n\nexport const upload = tus;',
  'import ReactNativeBlobUtil from "react-native-blob-util";\n\nexport const sdk = ReactNativeBlobUtil;',
  'import { uploadData } from "aws-amplify/storage";\n\nexport const upload = uploadData;',
  'import { Platform } from "react-native";\n\nexport const os = Platform.OS;',
  'import { expect } from "vitest";\n\nexport const check = expect;',
].flatMap((code) =>
  [CORE_FILE, ADAPTER_FILE].map((filePath) => [
    code,
    "@typescript-eslint/no-restricted-imports",
    filePath,
  ]),
);

const probes = [
  ...relativeImports,
  ...syntax,
  ...tsxProbes,
  ...fileProbes,
  ...clockProbes,
  ...coreGlobalProbes,
  ...importProbes,
];

const reexportingEntries = [
  "packages/core/src/index.ts",
  "packages/core/src/mock.ts",
  "packages/core/src/testing.ts",
  "packages/react/src/index.ts",
  "packages/adapters/memory/src/index.ts",
];

const allowed = [
  [
    'import { value } from "src/value";\n\nexport const copy = value;',
    CORE_FILE,
  ],
  ...reexportingEntries.map((filePath) => [
    'export { value } from "src/value";',
    filePath,
  ]),
  [
    "export const value = { key: 1 } satisfies Record<string, number>;",
    CORE_FILE,
  ],
  [
    "const first = 1;\nconst second = first + 1;\n\nexport { second };",
    CORE_FILE,
  ],
  [
    "export const isAborted = (signal: AbortSignal) => signal.aborted;",
    CORE_FILE,
  ],
  [
    "export const values = [1, 2].flatMap((value) => {\n  if (value < 2) {\n    return [];\n  }\n\n  return [value * 2];\n});",
    CORE_FILE,
  ],
  [
    "export const value = (flag: boolean) => {\n  if (flag) {\n    return 1;\n  }\n\n  return 2;\n};",
    CORE_FILE,
  ],
  [
    'export const value = (flag: boolean) => ({ state: flag ? "on" : "off" });',
    CORE_FILE,
  ],
  ["export const values = [1, 2].filter((value) => value > 1);", CORE_FILE],
  [
    "export const values = [1, 2].map((value) => value * 2).join(', ');",
    CORE_FILE,
  ],
  [
    "export const getError = <TThrown>(thrown: TThrown) => thrown instanceof Error;",
    CORE_FILE,
  ],
  [
    "export const time = Date.now();\n\nexport const timer = setTimeout(() => {}, 1);\n\nexport const value = Math.random();",
    "packages/core/src/utils/internal/clock/createSystemClock.ts",
  ],
  [
    "export const value = Math.random();",
    "packages/core/src/utils/Porter.test.ts",
  ],
  ["export const time = Date.now();", "packages/core/src/utils/Porter.test.ts"],
  ["export const date = new Date(0);", CORE_FILE],
  [
    'export const count = Number.parseInt("1", 10);\n\nexport const text = (1).toString();',
    CORE_FILE,
  ],
  [
    'export const frozen = Object.freeze({ key: 1 });\n\nexport const token = Symbol("porter");',
    CORE_FILE,
  ],
  [
    'import { expect } from "vitest";\n\nexport const matcher = expect.any(Number);',
    "packages/core/src/utils/Porter.test.ts",
  ],
  [
    "export const request = new XMLHttpRequest();",
    "packages/adapters/xhr/src/xhrTransport.ts",
  ],
  [
    'import type { FirebaseStorage } from "firebase/storage";\n\nexport type Storage = FirebaseStorage;',
    ADAPTER_FILE,
  ],
  [
    'import { expect } from "vitest";\n\nexport const check = expect;',
    "packages/adapters/memory/src/memory.test.ts",
  ],
  [
    'import { value } from "./value";\n\nexport const copy = value;',
    "packages/svelte/src/utilities/lint-probe.ts",
  ],
  ["export interface Register {}", "packages/react/src/types/Register.ts"],
  [
    'declare module "@priemskiyyy/porter-react" {\n  interface Register {\n    porter: string;\n  }\n}\n\nexport {};',
    "examples/react/src/types/Register.d.ts",
  ],
];

const getRuleIds = async (code, filePath) => {
  const [result] = await eslint.lintText(code, { filePath });

  return result.messages.map(
    (message) => message.ruleId ?? `parse error: ${message.message}`,
  );
};

// Every miss is collected rather than thrown at the first one.
const misses = [];

for (const [code, rule, filePath = CORE_FILE] of probes) {
  const ruleIds = await getRuleIds(code, filePath);

  if (!ruleIds.includes(rule)) {
    misses.push(`Missing lint rejection: ${rule} in ${filePath}: ${code}`);
  }
}

for (const [code, filePath] of allowed) {
  const ruleIds = await getRuleIds(code, filePath);

  if (ruleIds.length > 0) {
    misses.push(
      `Unexpected lint report ${ruleIds.join(", ")} in ${filePath}: ${code}`,
    );
  }
}

assert.deepEqual(misses, [], misses.join("\n"));

console.log(
  `Verified ${probes.length} syntax restrictions and ${allowed.length} allowed forms.`,
);
