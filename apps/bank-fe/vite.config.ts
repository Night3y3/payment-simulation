import { THEME_SCRIPT } from "@repo/ui/theme-script";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const port = Number(
  new URL(process.env.BANK_APP_URL ?? "http://localhost:5173").port,
);
const proxy = { "/api": process.env.BANK_API_URL ?? "http://localhost:3002" };

const themeScript: Plugin = {
  name: "theme-script",
  transformIndexHtml: () => [
    { tag: "script", children: THEME_SCRIPT, injectTo: "head-prepend" },
  ],
};

export default defineConfig({
  plugins: [react(), themeScript],
  server: { port, strictPort: true, proxy },
  preview: { port, strictPort: true, proxy },
});
