import "@fontsource-variable/anek-latin";
import "@repo/ui/styles.css";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppInspector } from "../components/AppInspector";

export const metadata: Metadata = {
  title: { default: "PaySim Merchant", template: "%s | PaySim Merchant" },
  description: "Simulated merchant payments. No real money moves.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-app="merchant">
      <body>
        {children}
        <AppInspector />
      </body>
    </html>
  );
}
