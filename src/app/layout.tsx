import type { Metadata, Viewport } from "next";
import { Inria_Serif, Roboto } from "next/font/google";
import { PwaRegister } from "@/components/PwaRegister";
import "./globals.css";

const roboto = Roboto({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-roboto",
  display: "swap",
});

const inriaSerif = Inria_Serif({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-inria-serif",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "HB Pulse — Stay informed. Think ahead.",
    template: "%s · HB Pulse",
  },
  description:
    "Internal AI intelligence publication for Hidden Brains employees. Plain-English briefings, practical examples, and client applications.",
  robots: {
    index: false,
    follow: false,
  },
  icons: {
    icon: "/icons/hb-pulse-icon.svg",
    apple: "/icons/hb-pulse-icon.svg",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FAFAF8" },
    { media: "(prefers-color-scheme: dark)", color: "#0E1116" },
  ],
};

/**
 * Minimal synchronous inline script to prevent theme flash (FOUC) before paint,
 * matching Modern Web Guidance's dark-mode-toggle specification.
 */
const themeInitScript = `try{var v=localStorage.getItem("color-scheme");var m=document.querySelector('meta[name="color-scheme"]');if(m&&(v==="light"||v==="dark")){m.content=v;}}catch(e){}`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${roboto.variable} ${inriaSerif.variable}`}
      suppressHydrationWarning
    >
      <head>
        <meta name="color-scheme" content="light dark" />
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-svh antialiased bg-canvas text-ink">
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}
