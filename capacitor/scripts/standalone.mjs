import { build } from "vite";
import { readFileSync, writeFileSync } from "node:fs";
const result = await build({
  build: {
    write: false,
    assetsInlineLimit: 1024 * 1024,
    chunkSizeWarningLimit: 2000,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});
const files = result.output;
const asset = (name, mime) =>
  "data:" + mime + ";base64," + readFileSync("public/" + name, "base64");
const js = files
  .find((f) => f.type === "chunk")
  .code.replaceAll("./clouds.webp", asset("clouds.webp", "image/webp"))
  .replaceAll(/<\/script/gi, "<\\/script");
const css = files
  .find((f) => f.fileName.endsWith(".css"))
  .source.replaceAll("../title.webp", asset("title.webp", "image/webp"));
const html = files
  .find((f) => f.fileName === "index.html")
  .source.replace(/<link rel="preload"[^>]*>/, "")
  .replace("./star.svg", asset("star.svg", "image/svg+xml"))
  .replace(
    /<script type="module"[^>]*><\/script>/,
    () => '<script type="module">' + js + "</script>",
  )
  .replace(/<link rel="stylesheet"[^>]*>/, () => "<style>" + css + "</style>");
if (
  /(?:src|href)="\.\/|url\(\.\.?\//.test(html) ||
  html.includes("./clouds.webp")
)
  throw Error("External assets detected");
writeFileSync(
  "AETHER-OC.html",
  html + "\n<!--\n" + readFileSync("public/THIRD-PARTY.txt", "utf8") + "\n-->",
);
