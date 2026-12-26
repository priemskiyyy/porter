import { svelte } from "@sveltejs/vite-plugin-svelte";
import vue from "@vitejs/plugin-vue";
import { existsSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import solid from "vite-plugin-solid";
import { defineConfig } from "vitest/config";
import type { TestProjectConfiguration } from "vitest/config";

type ProjectOptions = {
  environment: "node" | "jsdom";
  dedupe: string[];
};

const getPath = (path: string) => fileURLToPath(new URL(path, import.meta.url));

const exists = (path: string) => existsSync(new URL(path, import.meta.url));

const project = (
  directory: string,
  name: string,
  options: Partial<ProjectOptions> = {},
) =>
  ({
    extends: true,
    resolve: {
      alias: { src: getPath(`./${directory}/${name}/src`) },
      dedupe: options.dedupe ?? [],
    },
    test: {
      name,
      include: [`${directory}/${name}/src/**/*.test.{ts,tsx}`],
      environment: options.environment ?? "node",
    },
  }) satisfies TestProjectConfiguration;

// Every adapter is an ordinary node project named after its folder, so a new
// one is tested without being listed here.
const getAdapterProjects = () => {
  if (!exists("./packages/adapters")) {
    return [];
  }

  return readdirSync(getPath("./packages/adapters")).flatMap((name) => {
    if (!exists(`./packages/adapters/${name}/package.json`)) {
      return [];
    }

    return [project("packages/adapters", name)];
  });
};

const reactProjects: TestProjectConfiguration[] = [
  {
    ...project("packages", "react", {
      environment: "jsdom",
      // A binding must render against the same React instance as the renderer under test.
      dedupe: ["react", "react-dom"],
    }),
    test: {
      name: "react",
      environment: "jsdom",
      include: ["packages/react/src/**/*.test.{ts,tsx}"],
      exclude: ["**/*.server.test.{ts,tsx}"],
    },
  },
  {
    ...project("packages", "react", { dedupe: ["react", "react-dom"] }),
    test: {
      name: "react-ssr",
      environment: "node",
      include: ["packages/react/src/**/*.server.test.{ts,tsx}"],
    },
  },
];

const vueProjects: TestProjectConfiguration[] = [
  {
    ...project("packages", "vue", { environment: "jsdom", dedupe: ["vue"] }),
    test: {
      name: "vue",
      environment: "jsdom",
      include: ["packages/vue/src/**/*.test.ts"],
      exclude: ["**/*.server.test.ts"],
    },
  },
  {
    ...project("packages", "vue", { dedupe: ["vue"] }),
    test: {
      name: "vue-ssr",
      environment: "node",
      include: ["packages/vue/src/**/*.server.test.ts"],
    },
  },
];

const solidProjects: TestProjectConfiguration[] = [
  {
    ...project("packages", "solid"),
    plugins: [solid()],
    resolve: {
      alias: { src: getPath("./packages/solid/src") },
      conditions: ["development", "browser"],
      dedupe: ["solid-js"],
    },
    test: {
      name: "solid",
      environment: "jsdom",
      include: ["packages/solid/src/**/*.test.{ts,tsx}"],
      exclude: ["**/*.server.test.tsx"],
      server: { deps: { inline: [/solid-js/, /@solidjs\/testing-library/] } },
    },
  },
  {
    ...project("packages", "solid"),
    plugins: [solid({ ssr: true })],
    test: {
      name: "solid-ssr",
      environment: "node",
      include: ["packages/solid/src/**/*.server.test.tsx"],
    },
  },
];

const svelteProjects: TestProjectConfiguration[] = [
  {
    ...project("packages", "svelte"),
    plugins: [svelte({ configFile: false })],
    resolve: { conditions: ["browser"] },
    test: {
      name: "svelte",
      environment: "jsdom",
      include: ["packages/svelte/src/**/*.test.ts"],
      exclude: ["**/*.server.test.ts"],
    },
  },
  {
    ...project("packages", "svelte"),
    plugins: [svelte({ configFile: false })],
    test: {
      name: "svelte-ssr",
      environment: "node",
      include: ["packages/svelte/src/**/*.server.test.ts"],
    },
  },
];

// The devtools panel is Solid: it needs the Solid plugin and browser
// resolution so effects run in jsdom. Its wrappers are tested against every
// binding, so the Svelte and Vue plugins join in.
const devtoolsProjects: TestProjectConfiguration[] = [
  {
    extends: true,
    plugins: [solid(), svelte({ configFile: false }), vue()],
    resolve: {
      alias: {
        src: getPath("./packages/devtools/src"),
        "@priemskiyyy/porter-devtools": getPath(
          "./packages/devtools/src/index.ts",
        ),
      },
      conditions: ["development", "browser"],
      dedupe: ["react", "react-dom", "vue", "solid-js"],
    },
    test: {
      name: "devtools",
      include: ["packages/devtools/src/**/*.test.{ts,tsx}"],
      environment: "jsdom",
      server: { deps: { inline: [/solid-js/, /@solidjs\/testing-library/] } },
    },
  },
];

const bindingProjects: Record<string, TestProjectConfiguration[]> = {
  react: reactProjects,
  vue: vueProjects,
  solid: solidProjects,
  svelte: svelteProjects,
  devtools: devtoolsProjects,
};

const exampleAliases = (name: string) => ({
  src: getPath(`./examples/${name}/src`),
});

// The examples are tested like applications: through their buttons, over the
// built packages they import by name. Each joins once its directory exists.
const exampleProjects: Record<string, TestProjectConfiguration[]> = {
  shared: [
    {
      extends: true,
      test: {
        name: "example-shared",
        include: ["examples/shared/**/*.test.ts"],
      },
    },
  ],
  react: [
    {
      extends: true,
      resolve: {
        alias: exampleAliases("react"),
        dedupe: ["react", "react-dom"],
      },
      test: {
        name: "example-react",
        include: ["examples/react/src/**/*.test.{ts,tsx}"],
        environment: "jsdom",
        // Node would load the icons with their own React; through Vite they share the deduplicated one.
        server: { deps: { inline: ["@phosphor-icons/react"] } },
      },
    },
  ],
  vue: [
    {
      extends: true,
      plugins: [vue()],
      resolve: { alias: exampleAliases("vue"), dedupe: ["vue"] },
      test: {
        name: "example-vue",
        include: ["examples/vue/src/**/*.test.ts"],
        environment: "jsdom",
      },
    },
  ],
  solid: [
    {
      extends: true,
      plugins: [solid()],
      resolve: {
        alias: exampleAliases("solid"),
        conditions: ["development", "browser"],
        dedupe: ["solid-js"],
      },
      test: {
        name: "example-solid",
        include: ["examples/solid/src/**/*.test.{ts,tsx}"],
        environment: "jsdom",
        server: {
          deps: { inline: [/solid-js/, /@solidjs\/testing-library/] },
        },
      },
    },
  ],
  svelte: [
    {
      extends: true,
      plugins: [svelte({ configFile: false })],
      resolve: { alias: exampleAliases("svelte"), conditions: ["browser"] },
      test: {
        name: "example-svelte",
        include: ["examples/svelte/src/**/*.test.ts"],
        environment: "jsdom",
      },
    },
  ],
  expo: [
    {
      extends: true,
      resolve: {
        alias: exampleAliases("expo"),
        dedupe: ["react", "react-dom"],
      },
      test: {
        name: "example-expo",
        include: ["examples/expo/src/**/*.test.{ts,tsx}"],
        environment: "jsdom",
      },
    },
  ],
  server: [
    {
      extends: true,
      resolve: { alias: exampleAliases("server") },
      test: {
        name: "example-server",
        include: ["examples/server/src/**/*.test.ts"],
      },
    },
  ],
};

const getPresentProjects = (
  directory: string,
  projects: Record<string, TestProjectConfiguration[]>,
) =>
  Object.entries(projects).flatMap(([name, configurations]) => {
    if (!exists(`./${directory}/${name}/package.json`)) {
      return [];
    }

    return configurations;
  });

export default defineConfig({
  test: {
    globals: false,
    restoreMocks: true,
    // Node 26 has a localStorage of its own, which is empty and hides the one of jsdom.
    execArgv: ["--no-experimental-webstorage"],
    projects: [
      project("packages", "core"),
      ...getPresentProjects("packages", bindingProjects),
      ...getAdapterProjects(),
      ...getPresentProjects("examples", exampleProjects),
    ],
  },
});
