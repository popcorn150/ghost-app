import type { Metadata } from "next";
import { AppToaster } from "@/features/ui/app-toaster";
import "./globals.css";

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0f172a",
};

export const metadata: Metadata = {
  metadataBase: new URL("https://ghostplay.store"),
  applicationName: "GhostPlay",
  title: "Ghost",
  description: "Ghost is a secure platform for managing digital gaming listings with protected checkout flows.",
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
    canonical: "https://ghostplay.store",
  },
  openGraph: {
    title: "Ghost — Secure Digital Gaming Listings",
    description: "Protected listing, checkout, and delivery flows for digital gaming items.",
    type: "website",
    siteName: "GhostPlay",
    url: "https://ghostplay.store",
    images: [
      {
        url: "https://ghostplay.store/og-thumbnail.png",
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
    images: ["https://ghostplay.store/og-thumbnail.png"],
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
      </body>
    </html>
  );
}
