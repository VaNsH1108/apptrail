import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AppTrail",
  description: "Job application tracker that keeps itself up to date from Gmail",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
