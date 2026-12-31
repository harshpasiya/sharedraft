import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

// The only web font. It is served from this site and covers names and headings.
const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--display", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Sharedraft", template: "%s · Sharedraft" },
  description: "Write, import and share documents with your team.",
};

export const viewport: Viewport = { themeColor: "#eceff8" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={display.variable}>
      <body>{children}</body>
    </html>
  );
}
