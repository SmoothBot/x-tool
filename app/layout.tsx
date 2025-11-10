import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "X Post Metrics",
  description: "Get metrics for any X (Twitter) post",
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
