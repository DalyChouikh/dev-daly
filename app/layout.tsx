import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { getContent } from "@/lib/data";
import { signatureOf } from "@/lib/portfolio";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

const hankenGrotesk = localFont({
  src: "./fonts/hanken-grotesk-latin.woff2",
  variable: "--font-hanken-grotesk",
  weight: "400 800",
  display: "swap",
});

const grandstander = localFont({
  src: "./fonts/grandstander-latin.woff2",
  variable: "--font-grandstander",
  weight: "100 900",
  display: "swap",
});

const { profile } = getContent();
const title = `${profile.name} | ${profile.title}`;
const description = profile.introduction;

export const viewport: Viewport = { themeColor: "#ffc83d" };

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title,
  description,
  authors: [{ name: profile.name, url: SITE_URL }],
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    siteName: profile.displayName,
    title,
    description,
    images: [
      {
        url: "/brand/social-card.png",
        width: 1200,
        height: 630,
        alt: signatureOf(profile),
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: ["/brand/social-card.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${hankenGrotesk.variable} ${grandstander.variable}`}
    >
      <body>
        {children}
      </body>
    </html>
  );
}
