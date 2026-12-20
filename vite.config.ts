import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
// @ts-expect-error type error without @types/node package
import process from "node:process";
import pkg from "./package.json" with { type: "json" };
const host = process.env.TAURI_DEV_HOST;

/** The script and the style inside index.html, not in files of their own. Module scripts and
 *  `crossorigin` stylesheets are fetched with CORS checks, and older WebKit (macOS 12) gives
 *  pages served from `tauri://localhost` an opaque origin: Tauri's `Access-Control-Allow-Origin:
 *  tauri://localhost` then does not match and the interface never loads (black window). Inline
 *  code is not fetched at all; pictures (`<img>`) need no CORS. */
function inline(): Plugin {
  return {
    name: "campanella-inline",
    apply: "build",
    enforce: "post",
    generateBundle(_, bundle) {
      const html = bundle["index.html"];
      if (!html || html.type !== "asset") return;
      let page = String(html.source);
      for (const [name, item] of Object.entries(bundle)) {
        if (item.type === "chunk") {
          const tag = new RegExp(`<script type="module"[^>]*src="/${name.replace(/[.]/g, "\\.")}"></script>`);
          // A chunk loaded later (dynamic import) would be fetched with CORS: not allowed.
          if (!tag.test(page)) throw new Error(`campanella-inline: ${name} non è nella pagina (niente import() dinamici)`);
          page = page.replace(tag, () => `<script type="module">${item.code.replace(/<\/(script)/gi, "<\\/$1")}</script>`);
          delete bundle[name];
        } else if (name.endsWith(".css")) {
          const tag = new RegExp(`<link rel="stylesheet"[^>]*href="/${name.replace(/[.]/g, "\\.")}">`);
          page = page.replace(tag, () => `<style>${String(item.source)}</style>`);
          delete bundle[name];
        }
      }
      html.source = page;
    },
  };
}

// https://vite.dev/config/
export default defineConfig(() => ({
  plugins: [react(), tailwindcss(), inline()],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },

  // Vite options tailored for Tauri development and only applied in `tauri dev` or `tauri build`
  //
  // 1. prevent Vite from obscuring rust errors
  clearScreen: false,
  // 2. tauri expects a fixed port, fail if that port is not available
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 1421,
        }
      : undefined,
    watch: {
      // 3. tell Vite to ignore watching `src-tauri`
      ignored: ["**/src-tauri/**"],
    },
  },
}));
