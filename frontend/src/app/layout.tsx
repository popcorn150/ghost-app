import type { Metadata } from "next";
import { AppToaster } from "@/features/ui/app-toaster";
import { DemoBanner } from "@/features/demo-banner";
import "./globals.css";

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0f172a",
};

export const metadata: Metadata = {
  metadataBase: new URL("https://ghostplay.netlify.app"),
  applicationName: "GhostPlay",
  title: "Ghost",
  description: "GhostPlay portfolio demo for exploring digital gaming listings and interface flows.",
  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  manifest: "/site.webmanifest",
  alternates: {
    canonical: "https://ghostplay.netlify.app",
  },
  openGraph: {
    title: "Ghost — Secure Digital Gaming Listings",
    description: "Protected listing, checkout, and delivery flows for digital gaming items.",
    type: "website",
    siteName: "GhostPlay",
    url: "https://ghostplay.netlify.app",
    images: [
      {
        url: "https://ghostplay.netlify.app/og-thumbnail.png",
        width: 1200,
        height: 630,
        type: "image/png",
        alt: "GhostPlay digital listings platform",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Ghost — Secure Digital Gaming Listings",
    description: "Protected listing, checkout, and delivery flows for digital gaming items.",
    images: ["https://ghostplay.netlify.app/og-thumbnail.png"],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen antialiased">
        {children}
        <AppToaster />
        <DemoBanner />
      </body>
    </html>
  );
}
