import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { getContent } from "@/lib/data";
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
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL ?? "https://www.dev-daly.tn",
  ),
  title,
  description,
  keywords: [
    "Mohamed Ali Chouikh",
    "Software Engineer",
    "AI Engineer",
    "Full Stack Developer",
    "Go",
    "TypeScript",
    "React",
    "NestJS",
    "Next.js",
    "Portfolio",
  ],
  authors: [{ name: "Mohamed Ali Chouikh" }],
  creator: "Mohamed Ali Chouikh",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    siteName: `${profile.displayName}’s portfolio`,
    title,
    description,
    images: [
      {
        url: "/brand/social-card.png",
        width: 1200,
        height: 630,
        alt: "Daly Chouikh, software and AI engineer",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: ["/brand/social-card.png"],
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
