import type { Metadata } from "next";
import { hackathonConfig } from "@/hackathon.config";
import "./globals.css";

export const metadata: Metadata = {
  title: hackathonConfig.name,
  description: hackathonConfig.description,
  icons: hackathonConfig.branding.favicon ? { icon: hackathonConfig.branding.favicon } : undefined,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
