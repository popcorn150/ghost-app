import type { Metadata } from "next";
import { AppToaster } from "@/features/ui/app-toaster";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ghost",
  description: "Marketplace for gaming accounts",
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
