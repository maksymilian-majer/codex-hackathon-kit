import type { Metadata } from "next";
import { hackathonConfig } from "@/hackathon.config";
import "./globals.css";

export const metadata: Metadata = {
  title: hackathonConfig.name,
  description: hackathonConfig.description,
  icons: { icon: "/favicon.svg" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
