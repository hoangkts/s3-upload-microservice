import type { Metadata } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "Upload Service Demo",
  description: "Next.js demo for the upload-service browser SDK."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
