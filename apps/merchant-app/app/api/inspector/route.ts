import { createInspectorRoute } from "@repo/inspector/server/next";

export const { GET, POST, DELETE } = createInspectorRoute(
  process.env.MERCHANT_APP_URL,
);
