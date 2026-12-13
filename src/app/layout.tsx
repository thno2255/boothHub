import type { Metadata, Viewport } from "next";
import { Alexandria, IBM_Plex_Sans_Arabic } from "next/font/google";
import "./globals.css";

// Body text: IBM Plex Sans Arabic (clear at small sizes, matching Latin). Headings: Alexandria.
const plex = IBM_Plex_Sans_Arabic({ subsets: ["arabic", "latin"], weight: ["300", "400", "500", "600", "700"], display: "swap", variable: "--font-plex" });
const alexandria = Alexandria({ subsets: ["arabic", "latin"], display: "swap", variable: "--font-display" });

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://boothhub-sa.com";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "بوث هب | احجز بوثك في المعارض السعودية", template: "%s | بوث هب" },
  description: "منصة سعودية لحجز بوثات المعارض: تصفّح المعارض، واختر بوثك من مخطط القاعة، وتابع طلبك. وللمنظمين: انشر معرضك واستقبل طلبات الحجز.",
  openGraph: {
    type: "website",
    locale: "ar_SA",
    siteName: "بوث هب",
    title: "بوث هب | احجز بوثك في المعارض السعودية",
    description: "تصفّح المعارض، واختر بوثك من مخطط القاعة، وأرسل طلبك للمنظم.",
    images: [{ url: "/branding/logo.png", width: 1200, height: 630, alt: "بوث هب" }],
  },
  twitter: { card: "summary_large_image" },
  alternates: { languages: { ar: "/", en: "/en" } },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1220" },
  ],
};

// Applies the saved theme before the first paint, so dark mode doesn't flash white
const themeScript = `(function(){var h=document.documentElement;try{var p=location.pathname;if(p==='/en'||p.indexOf('/en/')===0||(/^\\/(dashboard|admin)(\\/|$)/.test(p)&&/(^|; )bh_lang=en(;|$)/.test(document.cookie))){h.lang='en';h.dir='ltr'}}catch(e){}try{var t=localStorage.getItem('bh_theme');var d=t==='dark'||((!t||t==='system')&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(d)h.classList.add('dark')}catch(e){}})()`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning className={`${plex.variable} ${alexandria.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className={plex.className}>
        {children}
      </body>
    </html>
  );
}
