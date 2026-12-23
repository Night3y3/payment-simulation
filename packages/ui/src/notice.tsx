import type { ReactNode } from "react";

interface NoticeProps {
  tone: "positive" | "negative";
  children: ReactNode;
}

const TONES = {
  positive: "border-positive text-positive",
  negative: "border-negative text-negative",
};

export const Notice = ({ tone, children }: NoticeProps) => (
  <p
    role={tone === "negative" ? "alert" : "status"}
    className={`border-l-4 bg-surface px-3 py-2 ${TONES[tone]}`}
  >
    {children}
  </p>
);
