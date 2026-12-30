import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { PORTS, SERVERS } from "porter-integration/shared/endpoints";

const getPath = (path: string) => fileURLToPath(new URL(path, import.meta.url));

// The page is a browser build served by `vite preview`; the backend is a
// Node build, like the example server it hosts.
export default defineConfig(({ isSsrBuild }) => {
  if (isSsrBuild === true) {
    return {
      // The example server imports its own modules as src/...
      resolve: { alias: { src: getPath("../examples/server/src") } },
      build: { outDir: "dist/backend", target: "node22", emptyOutDir: true },
    };
  }

  return {
    root: getPath("./page"),
    build: { outDir: getPath("./dist/page"), emptyOutDir: true },
    preview: {
      host: "127.0.0.1",
      port: PORTS.page,
      strictPort: true,
      // Supabase Storage answers no CORS by itself. The gateway of a project does.
      proxy: {
        "/supabase": {
          target: SERVERS.supabase,
          rewrite: (path) => path.replace("/supabase", ""),
        },
      },
    },
  };
});
