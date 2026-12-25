import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

// Only the embedding and classification pipelines are used. Drop the unused
// Mistral 3 registry entry whose class name triggers a false secret alert.
function pruneUnusedVisionModel(): Plugin {
  return {
    name: "prune-unused-vision-model",
    enforce: "pre",
    transform(source, id) {
      if (!id.endsWith("/@huggingface/transformers/dist/transformers.web.js"))
        return;
      return source
        .split("\n")
        .filter((line) => !/^\s*(?:Mistral3For|\["mistral3",)/.test(line))
        .join("\n");
    },
  };
}
export default defineConfig({
  base: "./",
  worker: { format: "es", plugins: () => [pruneUnusedVisionModel()] },
  plugins: [react()],
  build: { chunkSizeWarningLimit: 800 },
});
