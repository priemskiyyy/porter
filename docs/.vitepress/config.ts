import { readFileSync } from "node:fs";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitepress";

const siteUrl = process.env.DOCS_SITE_URL;

const repositoryUrl =
  process.env.DOCS_REPOSITORY_URL ?? "https://github.com/priemskiyyy/porter";

const base =
  process.env.DOCS_BASE_PATH ?? (siteUrl ? new URL(siteUrl).pathname : "/");

const description =
  "Typed file writes and uploads with honest transfer state, for the web and React Native. One queue, retries that only replay what is safe, cancellation that never claims a rollback, and three facts kept apart: the bytes were sent, the provider committed them, your backend confirmed them.";

// llms.txt lists every guide with its description; llms-full.txt inlines them.
const writeLlmsText = async (srcDir: string, outDir: string) => {
  const origin = siteUrl ? siteUrl.replace(/\/$/, "") : base.replace(/\/$/, "");

  const files = (await readdir(srcDir, { recursive: true }))
    .filter((file) => file.endsWith(".md"))
    .filter((file) => !file.startsWith(".vitepress"))
    .filter((file) => file !== "README.md" && file !== "index.md")
    .sort();

  const pages = await Promise.all(
    files.map(async (file) => {
      const path = join(srcDir, file);

      // An adapter's page includes its package README, so both files carry what it includes.
      const source = (await readFile(path, "utf8")).replace(
        /<!--@include: ([^>]+)-->/g,
        (_, included: string) =>
          readFileSync(resolve(dirname(path), included.trim()), "utf8"),
      );

      const title = source.match(/^# (.+)$/m)?.[1] ?? file;
      const summary = source.match(/^description: "(.+)"$/m)?.[1] ?? "";
      const url = `${origin}/${file.replace(/\.md$/, "")}`;

      return { title, summary, url, source };
    }),
  );

  const index = [
    "# Porter",
    "",
    `> ${description}`,
    "",
    "## Docs",
    "",
    ...pages.map(
      ({ title, summary, url }) => `- [${title}](${url}): ${summary}`,
    ),
    "",
  ].join("\n");

  const full = pages
    .map(({ url, source }) => `<!-- ${url} -->\n${source.trim()}`)
    .join("\n\n---\n\n");

  await writeFile(join(outDir, "llms.txt"), index);
  await writeFile(join(outDir, "llms-full.txt"), `${full}\n`);
};

export default defineConfig({
  base,
  lang: "en-US",
  title: "Porter",
  description,
  head: [
    [
      "link",
      { rel: "icon", type: "image/svg+xml", href: `${base}favicon.svg` },
    ],
    ["meta", { property: "og:type", content: "website" }],
    ["meta", { property: "og:site_name", content: "Porter" }],
    ["meta", { name: "twitter:card", content: "summary" }],
    ["meta", { name: "theme-color", content: "#0f766e" }],
  ],
  ...(siteUrl ? { sitemap: { hostname: siteUrl } } : {}),
  vite: {
    resolve: {
      alias: { src: fileURLToPath(new URL(".", import.meta.url)) },
    },
  },
  buildEnd: async ({ outDir, srcDir }) => {
    const sitemap = siteUrl
      ? `Sitemap: ${new URL("sitemap.xml", `${siteUrl.replace(/\/$/, "")}/`).href}\n`
      : "";

    await writeFile(
      join(outDir, "robots.txt"),
      `User-agent: *\nAllow: /\n${sitemap}`,
    );
    await writeLlmsText(srcDir, outDir);
  },
  transformHead: ({ pageData }) => {
    const title =
      pageData.title === "Porter" ? "Porter" : `${pageData.title} | Porter`;

    const head: [string, Record<string, string>][] = [
      ["meta", { property: "og:title", content: title }],
      [
        "meta",
        {
          property: "og:description",
          content: pageData.description || description,
        },
      ],
      ["meta", { name: "twitter:title", content: title }],
      [
        "meta",
        {
          name: "twitter:description",
          content: pageData.description || description,
        },
      ],
    ];

    // Without a site URL the build omits canonical URLs rather than assume a host.
    if (!siteUrl) {
      return head;
    }

    const pagePath = pageData.relativePath
      .replace(/(^|\/)index\.md$/, "$1")
      .replace(/\.md$/, "");

    const url = new URL(pagePath, `${siteUrl.replace(/\/$/, "")}/`).href;

    head.push(
      ["link", { rel: "canonical", href: url }],
      ["meta", { property: "og:url", content: url }],
    );

    return head;
  },
  srcExclude: ["README.md"],
  ignoreDeadLinks: [
    // The Parcel demo is copied into dist/demo after the site builds.
    /^\/demo\//,
  ],
  cleanUrls: true,
  lastUpdated: true,
  themeConfig: {
    socialLinks: repositoryUrl ? [{ icon: "github", link: repositoryUrl }] : [],
    ...(repositoryUrl
      ? {
          editLink: { pattern: `${repositoryUrl}/edit/main/docs/:path` },
        }
      : {}),
    nav: [
      { text: "Guide", link: "/getting-started" },
      { text: "Adapters", link: "/adapters" },
      {
        text: "Frameworks",
        items: [
          { text: "React", link: "/react" },
          { text: "React Native and Expo", link: "/react-native" },
          { text: "Vue", link: "/vue" },
          { text: "Solid", link: "/solid" },
          { text: "Svelte", link: "/svelte" },
        ],
      },
      { text: "Parcel demo", link: "/examples" },
      {
        text: "Reference",
        items: [
          { text: "Writing an adapter", link: "/writing-an-adapter" },
          { text: "Errors", link: "/errors" },
          { text: "Verification matrix", link: "/verification" },
          { text: "Runtime architecture", link: "/internals/architecture" },
        ],
      },
    ],
    sidebar: [
      {
        text: "Start here",
        items: [
          { text: "What Porter is", link: "/" },
          { text: "Getting started", link: "/getting-started" },
          { text: "The model", link: "/mental-model" },
          { text: "The Parcel demo", link: "/examples" },
        ],
      },
      {
        text: "Writing files",
        items: [
          { text: "Keys and sources", link: "/keys-and-sources" },
          { text: "Transfers and effects", link: "/transfers" },
          {
            text: "Retries and cancellation",
            link: "/retries-and-cancellation",
          },
          { text: "Reads", link: "/reads" },
        ],
      },
      {
        text: "Adapters",
        items: [
          { text: "Choose an adapter", link: "/adapters" },
          { text: "Other providers", link: "/providers" },
          { text: "HTTP", link: "/adapters/http" },
          { text: "S3 and R2", link: "/adapters/s3" },
          { text: "Google Cloud Storage", link: "/adapters/gcs" },
          { text: "Supabase", link: "/adapters/supabase" },
          { text: "Firebase", link: "/adapters/firebase" },
          { text: "AWS Amplify", link: "/adapters/amplify" },
          {
            text: "React Native Firebase",
            link: "/adapters/firebase-react-native",
          },
          { text: "tus", link: "/adapters/tus" },
          { text: "Expo", link: "/adapters/expo" },
          {
            text: "React Native blob util",
            link: "/adapters/react-native-blob-util",
          },
          { text: "XHR transport", link: "/adapters/xhr" },
          { text: "OPFS", link: "/adapters/opfs" },
          { text: "Memory", link: "/adapters/memory" },
          { text: "Writing an adapter", link: "/writing-an-adapter" },
        ],
      },
      {
        text: "Frameworks",
        items: [
          { text: "React", link: "/react" },
          { text: "React Native and Expo", link: "/react-native" },
          { text: "Vue", link: "/vue" },
          { text: "Solid", link: "/solid" },
          { text: "Svelte", link: "/svelte" },
          { text: "Server rendering", link: "/server-rendering" },
        ],
      },
      {
        text: "Operate",
        items: [
          { text: "Security", link: "/security" },
          { text: "Diagnostics", link: "/diagnostics" },
          { text: "Devtools", link: "/devtools" },
          { text: "Testing", link: "/testing" },
          { text: "Errors", link: "/errors" },
          { text: "Verification matrix", link: "/verification" },
          { text: "Runtime architecture", link: "/internals/architecture" },
        ],
      },
    ],
    search: { provider: "local" },
    outline: { level: [2, 3] },
    footer: { message: "Released under the MIT License." },
  },
});
