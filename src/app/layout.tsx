import type { Metadata, Viewport } from "next";
import { Providers } from "@/components/providers";
import "./globals.css";

const description =
  "Share one link priced in naira, cedi or shilling. Clients pay with any token they hold, and Oware splits every payment into spend, dollars, US stocks and gold.";

export const metadata: Metadata = {
  // Set NEXT_PUBLIC_SITE_URL in production so social images get absolute URLs
  metadataBase: process.env.NEXT_PUBLIC_SITE_URL
    ? new URL(process.env.NEXT_PUBLIC_SITE_URL)
    : undefined,
  title: {
    default: "Oware · Get paid in any token, spend in your own currency",
    template: "%s · Oware",
  },
  description,
  applicationName: "Oware",
  keywords: [
    "Oware",
    "Solana",
    "payments",
    "freelancers",
    "Nigeria",
    "Ghana",
    "Kenya",
    "naira",
    "USDC",
  ],
  openGraph: {
    type: "website",
    siteName: "Oware",
    title: "Oware · Get paid in any token, spend in your own currency",
    description,
    locale: "en_NG",
  },
  twitter: {
    card: "summary_large_image",
    title: "Oware · Get paid in any token, spend in your own currency",
    description,
  },
  appleWebApp: { title: "Oware", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F4F4EE" },
    { media: "(prefers-color-scheme: dark)", color: "#10160F" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin=""
        />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700;12..96,800&family=Inter:wght@400;500;600&family=Outfit:wght@300;400;500;600&display=swap"
        />
      </head>
      <body className="min-h-full">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
