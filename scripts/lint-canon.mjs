import { existsSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { ESLint } from "eslint";
import { workspace } from "./packages.mjs";

// Canon is a private package, so its rules come from a checkout of the owner: ASSAY_CANON=~/canon pnpm lint:canon

const checkout = process.env.ASSAY_CANON;

if (checkout === undefined) {
  console.error(
    "Set ASSAY_CANON to a built checkout of priemskiyyy/canon, for example ASSAY_CANON=~/canon pnpm lint:canon",
  );
  process.exit(1);
}

const entry = path.join(checkout, "packages/eslint-config/dist/configs.js");

if (!existsSync(entry)) {
  console.error(`${entry} does not exist. Build Canon first: pnpm build`);
  process.exit(1);
}

const { base, formatting, library, node, typeChecked, typescript } =
  await import(pathToFileURL(entry).href);

const sources = ["packages/**/src/**/*.{ts,tsx}"];

const FIXABLE = ["import-x/order", "@typescript-eslint/array-type"];

const eslint = new ESLint({
  cwd: workspace,
  // Only what cannot change a meaning. The other fixes rewrite types that users extend.
  fix:
    process.argv.includes("--fix") &&
    (({ ruleId }) => FIXABLE.includes(ruleId)),
  overrideConfigFile: true,
  overrideConfig: [
    {
      ignores: [
        "**/dist/**",
        "**/node_modules/**",
        "**/.svelte-kit/**",
        ".artifacts/**",
        "docs/.vitepress/**",
        "scripts/snippets.*.d.ts",
        // Wrong on purpose.
        "**/*.contracts.{ts,tsx}",
        // Apps of their own, with their own aliases, as an agent finds them.
        "evals/*/**",
      ],
    },
    ...base,
    ...typescript(),
    ...typeChecked({ tsconfigRootDir: workspace, files: sources }),
    ...library({
      files: sources,
      entryPoints: [
        "packages/*/src/index.ts",
        "packages/adapters/*/src/index.ts",
        "packages/core/src/{mock,testing}.ts",
      ],
    }),
    ...node({ files: ["scripts/**/*.mjs", "evals/run.mjs", "*.config.js"] }),
    formatting,
    {
      // They print what they found.
      files: [
        "scripts/**/*.mjs",
        "examples/server/src/main.ts",
        "integration/backend/*.ts",
      ],
      rules: { "no-console": "off" },
    },
    {
      rules: {
        // TypeScript does not see that a listener of the application may have ended the transfer, or that a signal was aborted meanwhile. That question is what keeps an ended transfer ended.
        "@typescript-eslint/no-unnecessary-condition": "off",
        // Porter's own rules forbid `unknown`, so what was thrown is a type parameter.
        "@typescript-eslint/no-unnecessary-type-parameters": "off",
        "@typescript-eslint/use-unknown-in-catch-callback-variable": "off",
        // An operation that answers at once still has to turn a throw into a rejection, which `async` does.
        "@typescript-eslint/require-await": "off",
        // A public type says what it is, and does not lean on the default of another one.
        "@typescript-eslint/no-unnecessary-type-arguments": "off",
        // An adapter's operations say what they take, or the packed types follow the code.
        "canon/no-unnecessary-type-annotations": "off",
        // A method signature is how a parameter of an SDK's structural type stays bivariant.
        "@typescript-eslint/method-signature-style": "off",
        // The names were there before Canon, and `released` or `sent` read well without a prefix.
        "@typescript-eslint/naming-convention": "off",
        // The queue and the cleanups are lists with one owner, and what `splice` takes out is the answer.
        "canon/no-array-mutation": "off",
        // A text is spread by code points on purpose, to find a control character or half of a pair.
        "@typescript-eslint/no-misused-spread": "off",
        // The patterns are written as the provider or the RFC writes them.
        "regexp/no-unused-capturing-group": "off",
        "regexp/prefer-quantifier": "off",
        "regexp/prefer-w": "off",
        "regexp/use-ignore-case": "off",
      },
    },
    {
      // None of them rejects: each turns a throw into the failed answer.
      files: [
        "packages/core/src/utils/internal/operations/PendingOperation.ts",
        "packages/core/src/utils/internal/transfers/TransferQueue.ts",
      ],
      rules: { "@typescript-eslint/no-floating-promises": "off" },
    },
    {
      // It builds an error, which cannot throw.
      files: ["packages/core/src/utils/internal/runtime/Runtime.ts"],
      rules: { "canon/no-promise-resolve-call": "off" },
    },
    {
      // Two members are asked for, and the third is the one that is left.
      files: [
        "packages/core/src/utils/internal/transfers/TransferExecution.ts",
        "packages/adapters/tus/src/utils/getUploadFile.ts",
      ],
      rules: { "canon/no-partial-union-checks": "off" },
    },
    {
      // `JSON.parse` answers any, and the line after it checks what came.
      files: [
        "packages/adapters/gcs/src/utils/getObjectSize.ts",
        "packages/adapters/supabase/src/utils/getDownloadError.ts",
        "packages/devtools/src/hooks/useStoredValue.ts",
      ],
      rules: {
        "@typescript-eslint/no-unsafe-assignment": "off",
        "@typescript-eslint/no-unsafe-argument": "off",
        "@typescript-eslint/no-unsafe-call": "off",
      },
    },
    {
      // Where a browser refuses its storage, the panel forgets its place and works. An example shows what an application does with a failure, and the servers and runs print it.
      files: [
        "packages/devtools/src/hooks/useStoredValue.ts",
        "examples/**/*.{ts,tsx}",
        "integration/**/*.ts",
        "scripts/test-device.mjs",
      ],
      rules: { "canon/no-swallowed-errors": "off", "no-useless-return": "off" },
    },
    {
      // Private helpers, each with one caller that names the value.
      files: [
        "packages/adapters/opfs/src/opfs.ts",
        "packages/core/src/mock/createMockStorage.ts",
        "packages/devtools/src/{components,hooks,utils}/**/*.{ts,tsx}",
      ],
      rules: { "canon/no-boolean-parameters": "off" },
    },
    {
      // Declaration merging needs an interface.
      files: ["packages/*/src/types/Register.ts"],
      rules: {
        "canon/no-interfaces": "off",
        "@typescript-eslint/no-empty-object-type": "off",
      },
    },
    {
      // It reads files of this repository, which nobody else writes.
      files: ["scripts/verify-docs.mjs"],
      rules: { "no-nested-ternary": "off" },
    },
    {
      files: ["**/*.test.{ts,tsx}", "**/*.fixture.ts"],
      rules: {
        // An untyped value comes from JSON.parse, because casts are not allowed.
        "@typescript-eslint/no-unsafe-argument": "off",
        "@typescript-eslint/no-unsafe-assignment": "off",
        "@typescript-eslint/no-unsafe-call": "off",
        "@typescript-eslint/no-unsafe-member-access": "off",
        "@typescript-eslint/no-unsafe-return": "off",
        // What answers later is played by what answers at once.
        "@typescript-eslint/await-thenable": "off",
        "@typescript-eslint/no-floating-promises": "off",
        "canon/no-promise-resolve-call": "off",
        "no-promise-executor-return": "off",
        // The fake has the signature and the odd answers of the provider.
        "@typescript-eslint/no-extraneous-class": "off",
        "@typescript-eslint/prefer-optional-chain": "off",
        "canon/no-ambiguous-date-parsing": "off",
        "canon/no-boolean-parameters": "off",
        "canon/no-short-circuit-evaluation": "off",
        // A test lets go of what it holds, so that the collector may take it.
        "no-useless-assignment": "off",
        // It picks the few it looks at.
        "canon/no-partial-union-checks": "off",
      },
    },
  ],
});

const results = await eslint.lintFiles(["."]);

await ESLint.outputFixes(results);

const { format } = await eslint.loadFormatter("stylish");
const output = await format(results);

if (output !== "") {
  console.log(output);
}

if (
  results.some(
    ({ errorCount, warningCount }) => errorCount > 0 || warningCount > 0,
  )
) {
  process.exit(1);
}

console.log(`${results.length} files follow Canon.`);
