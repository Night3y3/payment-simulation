import { createInspectorRoute } from "@repo/inspector/server/next";

export const { GET, POST, DELETE } = createInspectorRoute(
  process.env.USER_APP_URL,
);
