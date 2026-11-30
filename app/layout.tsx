import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kestrel Pay — which doc is current",
  description: "Wikis and Slack decisions disagree. This shows the substantive decision and flags the older page.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
