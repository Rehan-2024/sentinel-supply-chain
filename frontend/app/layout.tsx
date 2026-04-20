import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SENTINEL v6.4 — Supply Chain Command Center",
  description:
    "AI-powered real-time supply chain monitoring with anomaly detection, predictive ETA, and blockchain audit trail.",
  keywords: ["supply chain", "IoT", "anomaly detection", "real-time monitoring", "AI"],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
