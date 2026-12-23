import "./globals.css";
import type { Metadata } from "next";
import "@fontsource-variable/anek-latin";
import { Providers } from "../provider";

export const metadata: Metadata = {
  title: "PaySim Merchant",
  description: "Simulated merchant payments",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}): JSX.Element {
  return (
    <html lang="en">
      <Providers>
        <body>{children}</body>
      </Providers>
    </html>
  );
}
