import "@fontsource-variable/anek-latin";
import { PANEL_SCRIPT } from "@repo/inspector/panel-script";
import "@repo/inspector/styles.css";
import "@repo/ui/styles.css";
import { THEME_SCRIPT } from "@repo/ui/theme-script";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppInspector } from "../components/AppInspector";

export const metadata: Metadata = {
  title: { default: "PaySim Merchant", template: "%s | PaySim Merchant" },
  description: "Simulated merchant payments. No real money moves.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-app="merchant" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{ __html: THEME_SCRIPT + PANEL_SCRIPT }}
        />
      </head>
      <body>
        {children}
        <AppInspector />
      </body>
    </html>
  );
}
