import eslint from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import svelte from "eslint-plugin-svelte";
import vue from "eslint-plugin-vue";
import tseslint from "typescript-eslint";

const toRestrictions = (entries) =>
  entries.map(([selector, message]) => ({ selector, message }));

const relativeImports = toRestrictions([
  [
    "ImportDeclaration[source.value=/^[.]/]",
    "Use src/... imports or public package imports.",
  ],
  [
    "ExportNamedDeclaration[source.value=/^[.]/]",
    "Use src/... imports for public exports.",
  ],
  [
    "ImportExpression[source.value=/^[.]/]",
    "Use src/... imports for dynamic imports.",
  ],
  [
    "TSImportType[source.value=/^[.]/]",
    "Use src/... imports for imported types.",
  ],
]);

// A constructor called as a function converts whatever it is given; name the
// conversion instead.
const constructorConversions = toRestrictions([
  [
    ":matches(CallExpression, NewExpression)[callee.name='Number']",
    "Do not convert with Number(): parse text with Number.parseInt(value, 10) or Number.parseFloat(value).",
  ],
  [
    ":matches(CallExpression, NewExpression)[callee.name='String']",
    "Do not convert with String(): call value.toString() or write a template literal.",
  ],
  [
    ":matches(CallExpression, NewExpression)[callee.name='Boolean']",
    'Do not convert with Boolean(): compare explicitly, such as value !== null or text !== "".',
  ],
  [
    ":matches(CallExpression, NewExpression)[callee.name=/^(BigInt|Object)$/]",
    "Do not convert with BigInt() or Object(): write the literal you mean.",
  ],
  [
    "CallExpression:not([callee.object.name='expect'][callee.property.name='any']) > Identifier.arguments[name=/^(Number|String|Boolean|BigInt|Object)$/]",
    "Do not pass a constructor as a conversion callback: write the arrow, such as (part) => Number.parseInt(part, 10) or (value) => value !== null.",
  ],
]);

const bannedSyntax = toRestrictions([
  [
    "TSAsExpression",
    "Do not use type assertions, including as const. Narrow the value, annotate the type, or use satisfies.",
  ],
  [
    "TSTypeAssertion",
    "Do not use type assertions. Narrow the value, annotate the type, or use satisfies.",
  ],
  ["TSNonNullExpression", "Narrow nullable values before using them."],
  [
    "TSUnknownKeyword",
    "Name the contract instead of unknown: a generic, a union or a parsed type.",
  ],
  ["TSEnumDeclaration", "Use a string union instead of an enum."],
  ["SwitchStatement", "Use explicit conditional dispatch."],
  [
    "UnaryExpression[operator='void']",
    "Handle promise completion and failures explicitly.",
  ],
  ["AssignmentExpression[operator='??=']", "Use explicit assignment."],
  ["AssignmentExpression[operator='||=']", "Use explicit assignment."],
  ["AssignmentExpression[operator='&&=']", "Use explicit assignment."],
  ["TSPropertySignature[readonly=true]", "Use mutable public property types."],
  ["TSIndexSignature[readonly=true]", "Use mutable index signatures."],
  ["PropertyDefinition[readonly=true]", "Use mutable property types."],
  ["TSParameterProperty[readonly=true]", "Use mutable property types."],
  [
    "TSMappedType[readonly]",
    "Do not add readonly mapped modifiers. Use the mutable type; published data is frozen at runtime.",
  ],
  ["TSTypeOperator[operator='readonly']", "Use mutable array types."],
  [
    "TSTypeReference[typeName.name=/^(Readonly|ReadonlyArray|ReadonlyMap|ReadonlySet|DeepReadonly)$/]",
    "Do not use readonly utility types. Use the mutable type; published data is frozen at runtime.",
  ],
  ["ExportAllDeclaration", "List public exports explicitly."],
  [
    "CallExpression[callee.property.name='map'][callee.object.callee.property.name='filter']",
    "Use one .flatMap() with early returns: return [] to skip, return [value] to keep.",
  ],
  [
    "CallExpression[callee.property.name='filter'][callee.object.callee.property.name='map']",
    "Use one .flatMap() with early returns: return [] to skip, return [value] to keep.",
  ],
  [
    "ReturnStatement > ConditionalExpression",
    "Return early from an if instead of returning a ternary.",
  ],
  [
    "ArrowFunctionExpression > ConditionalExpression.body",
    "Give the arrow a block that returns early from an if instead of a ternary body.",
  ],
  [
    "MemberExpression[property.name='throwIfAborted']",
    "React Native's AbortSignal has no throwIfAborted(): check signal.aborted.",
  ],
  [
    "MemberExpression[object.name='AbortSignal'][property.name=/^(abort|any|timeout)$/]",
    "React Native's AbortSignal has no static abort(), any() or timeout(): use an AbortController.",
  ],
  [
    "MemberExpression[property.name='reason'][object.property.name='signal']",
    "React Native's AbortSignal has no reason: reject with an error of your own.",
  ],
  [
    "MemberExpression[object.name='signal'][property.name='reason']",
    "React Native's AbortSignal has no reason: reject with an error of your own.",
  ],
  [
    "MemberExpression[object.name='structuredClone'], CallExpression[callee.name='structuredClone']",
    "Hermes has no structuredClone: copy the value explicitly.",
  ],
  [
    "CallExpression[callee.property.name=/^(toSorted|toReversed|toSpliced)$/]",
    "Hermes has no change-array-by-copy methods: copy, then sort.",
  ],
  [
    "MemberExpression[object.name='Object'][property.name='groupBy']",
    "Hermes has no Object.groupBy: reduce into a record.",
  ],
]).concat(constructorConversions);

const reexports = toRestrictions([
  [
    "ExportNamedDeclaration[source]",
    "Keep explicit re-exports at public package entry points only.",
  ],
]);

const clockReads = toRestrictions([
  [
    "MemberExpression[object.name='Date'][property.name='now']",
    "Read the time through the Porter clock: new Porter({ ..., clock }).",
  ],
  [
    "NewExpression[callee.name='Date'][arguments.length=0]",
    "Read the time through the Porter clock: new Porter({ ..., clock }).",
  ],
  [
    "CallExpression[callee.name='Date']",
    "Read the time through the Porter clock: new Porter({ ..., clock }).",
  ],
  [
    "MemberExpression[object.name='performance'][property.name='now']",
    "Read the time through the Porter clock: new Porter({ ..., clock }).",
  ],
  [
    "CallExpression[callee.name=/^(setTimeout|clearTimeout|setInterval|clearInterval)$/]",
    "Schedule through the Porter clock, never the host's timers.",
  ],
  [
    "MemberExpression[object.name='Math'][property.name='random']",
    "Draw randomness through the Porter clock: clock.random, never Math.random, called or passed.",
  ],
]);

// Adapters take the SDK the application configured and type it structurally,
// so no package source may import one at runtime. A type import is fine.
const providerImports = {
  paths: [
    "expo-file-system",
    "expo-document-picker",
    "firebase/storage",
    "firebase/app",
    "@react-native-firebase/storage",
    "@react-native-firebase/app",
    "@supabase/supabase-js",
    "@supabase/storage-js",
    "tus-js-client",
    "react-native-blob-util",
    "aws-amplify",
    "aws-amplify/storage",
    "@aws-amplify/storage",
    "react-native",
  ].map((name) => ({
    name,
    allowTypeImports: true,
    message:
      "No runtime code imports a provider SDK; the application passes it in, and the type is structural.",
  })),
  patterns: [
    {
      group: ["vitest", "@testing-library/*", "fast-check"],
      message: "Runtime code never imports a test runner or its helpers.",
    },
  ],
};

// The core is platform neutral: a host is reached only through an adapter,
// and time only through the clock.
const coreGlobals = [
  "window",
  "document",
  "navigator",
  "self",
  "XMLHttpRequest",
  "fetch",
  "setTimeout",
  "clearTimeout",
  "setInterval",
  "clearInterval",
  "requestAnimationFrame",
  "requestIdleCallback",
].map((name) => ({
  name,
  message:
    "The core is platform neutral: reach a host through an adapter and time through the Porter clock.",
}));

const typescriptRules = {
  curly: ["error", "all"],
  "no-else-return": ["error", { allowElseIf: false }],
  "@typescript-eslint/consistent-type-imports": "error",
  "@typescript-eslint/consistent-type-definitions": ["error", "type"],
  "@typescript-eslint/consistent-type-assertions": [
    "error",
    { assertionStyle: "never" },
  ],
  "@typescript-eslint/no-explicit-any": "error",
  "no-restricted-syntax": ["error", ...relativeImports, ...bannedSyntax],
};

const testFiles = [
  "packages/**/src/**/*.test.{ts,tsx}",
  "packages/**/src/**/*.fixture.{ts,tsx}",
  "packages/**/src/**/*.contracts.ts",
];

// The system clock is the one place that may read the host's time and timers,
// as the default of the clock option.
const clockDefault =
  "packages/core/src/utils/internal/clock/createSystemClock.ts";

const entryPoints = [
  "packages/*/src/index.ts",
  "packages/adapters/*/src/index.ts",
  "packages/core/src/mock.ts",
  "packages/core/src/testing.ts",
];

export default tseslint.config(
  {
    ignores: [
      "**/dist/**",
      "**/node_modules/**",
      "**/.svelte-kit/**",
      "**/.expo/**",
      ".artifacts/**",
      "docs/.vitepress/cache/**",
      "docs/.vitepress/dist/**",
      "test-results/**",
      "playwright-report/**",
    ],
  },
  {
    // No inline comment can switch a rule off; an exception is a file-scoped block here.
    linterOptions: { noInlineConfig: true },
  },
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  // Vue's rules only for single-file components; the binding's composables are plain TypeScript.
  ...vue.configs["flat/recommended"].map((config) => ({
    ...config,
    files: ["**/*.vue"],
  })),
  ...svelte.configs.recommended,
  {
    files: ["**/*.{js,mjs,ts,tsx,vue,svelte}"],
    rules: {
      "padding-line-between-statements": [
        "error",
        { blankLine: "always", prev: "*", next: ["const", "let"] },
        { blankLine: "always", prev: ["const", "let"], next: "*" },
        {
          blankLine: "any",
          prev: ["singleline-const", "singleline-let"],
          next: ["singleline-const", "singleline-let"],
        },
        { blankLine: "always", prev: "*", next: "block-like" },
        { blankLine: "always", prev: "block-like", next: "*" },
        { blankLine: "always", prev: "*", next: "return" },
      ],
    },
  },
  {
    files: ["**/*.{ts,tsx}"],
    rules: typescriptRules,
  },
  {
    // Declaration merging needs an interface, so each binding's Register is
    // one, and so is every augmentation of it.
    files: [
      "packages/*/src/types/Register.ts",
      "packages/*/src/types/Register.fixture.ts",
      "tests/types/*.ts",
      "examples/*/src/types/Register.d.ts",
    ],
    rules: {
      "@typescript-eslint/consistent-type-definitions": "off",
      "@typescript-eslint/no-empty-object-type": "off",
    },
  },
  {
    files: ["packages/**/src/**/*.{ts,tsx}"],
    ignores: entryPoints,
    rules: {
      "no-restricted-syntax": [
        "error",
        ...relativeImports,
        ...bannedSyntax,
        ...reexports,
      ],
    },
  },
  {
    files: ["packages/**/src/**/*.{ts,tsx}"],
    ignores: [...entryPoints, ...testFiles, clockDefault],
    rules: {
      "no-restricted-syntax": [
        "error",
        ...relativeImports,
        ...bannedSyntax,
        ...reexports,
        ...clockReads,
      ],
    },
  },
  {
    files: ["packages/**/src/**/*.{ts,tsx}"],
    ignores: testFiles,
    rules: {
      "@typescript-eslint/no-restricted-imports": ["error", providerImports],
    },
  },
  {
    files: ["packages/core/src/**/*.ts"],
    ignores: [...testFiles, clockDefault],
    rules: { "no-restricted-globals": ["error", ...coreGlobals] },
  },
  {
    // React rules only where React runs.
    files: [
      "packages/react/**/*.{ts,tsx}",
      "packages/devtools/src/react.ts",
      "packages/devtools/src/react.test.tsx",
      "examples/react/**/*.{ts,tsx}",
      "examples/expo/**/*.{ts,tsx}",
    ],
    plugins: { "react-hooks": reactHooks },
    rules: reactHooks.configs.recommended.rules,
  },
  {
    files: ["**/*.vue"],
    languageOptions: {
      parserOptions: {
        parser: tseslint.parser,
        extraFileExtensions: [".vue"],
      },
    },
    rules: {
      ...typescriptRules,
      "no-undef": "off",
      "vue/multi-word-component-names": ["error", { ignores: ["Application"] }],
      // Prettier owns template layout, including compact inline elements.
      "vue/singleline-html-element-content-newline": "off",
      "vue/max-attributes-per-line": "off",
      "vue/html-self-closing": "off",
    },
  },
  {
    files: ["**/*.svelte", "**/*.svelte.ts"],
    languageOptions: {
      parserOptions: {
        parser: tseslint.parser,
        extraFileExtensions: [".svelte"],
      },
    },
    rules: { ...typescriptRules, "no-undef": "off" },
  },
  {
    // svelte-package rewrites no aliases, so the Svelte binding imports by
    // relative path.
    files: ["packages/svelte/**/*.{ts,svelte}"],
    rules: { "no-restricted-syntax": ["error", ...bannedSyntax] },
  },
  {
    files: ["**/*.{js,mjs}"],
    languageOptions: {
      globals: {
        process: "readonly",
        console: "readonly",
        URL: "readonly",
        fetch: "readonly",
        AbortSignal: "readonly",
        setTimeout: "readonly",
        clearTimeout: "readonly",
        Buffer: "readonly",
      },
    },
    rules: { "no-restricted-syntax": ["error", ...constructorConversions] },
  },
);
