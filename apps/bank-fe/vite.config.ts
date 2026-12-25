import { PANEL_SCRIPT } from "@repo/inspector/panel-script";
import { THEME_SCRIPT } from "@repo/ui/theme-script";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const port = Number(
  new URL(process.env.BANK_APP_URL ?? "http://localhost:5173").port,
);
const proxy = { "/api": process.env.BANK_API_URL ?? "http://localhost:3002" };

const firstPaintScript: Plugin = {
  name: "first-paint-script",
  transformIndexHtml: () => [
    {
      tag: "script",
      children: THEME_SCRIPT + PANEL_SCRIPT,
      injectTo: "head-prepend",
    },
  ],
};

export default defineConfig({
  plugins: [react(), firstPaintScript],
  server: { port, strictPort: true, proxy },
  preview: { port, strictPort: true, proxy },
});
