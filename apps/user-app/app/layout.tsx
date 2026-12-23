import "./globals.css";
import type { Metadata } from "next";
import "@fontsource-variable/anek-latin";
import { Providers } from "../provider";
import { AppbarClient } from "../components/AppbarClient";

export const metadata: Metadata = {
  title: "PaySim Wallet",
  description: "Simulated digital wallet",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}): JSX.Element {
  return (
    <html lang="en">
      <Providers>
        <AppbarClient />
        <body>{children}</body>
      </Providers>
    </html>
  );
}
