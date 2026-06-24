import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import { Toaster } from "@/components/ui/sonner";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "PRD Forge — AI-Powered PRD Generation",
  description: "Transform ideas into production-ready PRDs with AI. PRD Forge helps teams create comprehensive product requirement documents through intelligent conversation.",
  keywords: ["PRD", "product requirements", "AI", "document generation", "product management"],
  authors: [{ name: "PRD Forge" }],
  icons: {
    icon: "/logo.svg",
  },
  openGraph: {
    title: "PRD Forge — AI-Powered PRD Generation",
    description: "Transform ideas into production-ready PRDs with AI",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        <Providers>
          {children}
          <Toaster richColors position="top-right" />
        </Providers>
      </body>
    </html>
  );
}