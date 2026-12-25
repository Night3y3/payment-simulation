import { createRecorder } from "@repo/inspector/server/next";

export const { recordAction, recordPage } = createRecorder("merchant");
