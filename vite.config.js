import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { readFileSync } from "fs";
import { renderPressKitDocument } from "./src/press-kit-document.js";

function pressKitPage() {
  return {
    name: "press-kit-page",
    transformIndexHtml: {
      order: "pre",
      handler(html, context) {
        if (path.resolve(context.filename) !== path.resolve(__dirname, "epk.html")) return html;
        const original = readFileSync(path.resolve(__dirname, "src/epk-source.txt"), "utf8");
        return {
          html: renderPressKitDocument(original),
          tags: [{ tag: "script", attrs: { type: "module", src: "/src/epk-page.js" }, injectTo: "body" }]
        };
      }
    }
  };
}

export default defineConfig({
  base: "/",
  plugins: [pressKitPage(), react()],
  build: {
    outDir: "docs",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, "index.html"),
        admin: path.resolve(__dirname, "admin.html"),
        shows: path.resolve(__dirname, "shows.html"),
        signup: path.resolve(__dirname, "signup.html"),
        about: path.resolve(__dirname, "about.html"),
        merch: path.resolve(__dirname, "merch.html"),
        gallery: path.resolve(__dirname, "gallery.html"),
        graffitiWall: path.resolve(__dirname, "graffiti-wall.html"),
        epk: path.resolve(__dirname, "epk.html"),
        contact: path.resolve(__dirname, "contact.html"),
        privacy: path.resolve(__dirname, "privacy.html"),
        terms: path.resolve(__dirname, "terms.html")
      }
    }
  }
});
