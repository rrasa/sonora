import { defineConfig, loadEnv } from "vite";
import { createHandler } from "./api/fallback.js";
export default defineConfig(({ mode }) => {
  const handler = createHandler(
    () =>
      process.env.YOUTUBE_API_KEY ||
      loadEnv(mode, process.cwd(), "YOUTUBE_API_KEY").YOUTUBE_API_KEY,
  );
  function install(server) {
    server.middlewares.use("/api/fallback", handler);
  }
  return {
    plugins: [
      {
        name: "sonora-search",
        configureServer: install,
        configurePreviewServer: install,
      },
    ],
  };
});
