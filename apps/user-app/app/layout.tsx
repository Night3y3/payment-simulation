import "@fontsource-variable/anek-latin";
import "@repo/ui/styles.css";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppInspector } from "../components/AppInspector";

export const metadata: Metadata = {
  title: { default: "PaySim Wallet", template: "%s | PaySim Wallet" },
  description: "A simulated digital wallet. No real money moves.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-app="wallet">
      <body>
        {children}
        <AppInspector />
      </body>
    </html>
  );
}
