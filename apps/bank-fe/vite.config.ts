import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const port = Number(
  new URL(process.env.BANK_APP_URL ?? "http://localhost:5173").port,
);
const proxy = { "/api": process.env.BANK_API_URL ?? "http://localhost:3002" };

export default defineConfig({
  plugins: [react()],
  server: { port, strictPort: true, proxy },
  preview: { port, strictPort: true, proxy },
});
