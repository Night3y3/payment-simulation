import type { ReactNode } from "react";
import { Alert } from "./components/alert";

interface NoticeProps {
  tone: "positive" | "negative";
  children: ReactNode;
}

export const Notice = ({ tone, children }: NoticeProps) => (
  <Alert
    role={tone === "negative" ? "alert" : "status"}
    variant={tone === "negative" ? "destructive" : "positive"}
  >
    {children}
  </Alert>
);
