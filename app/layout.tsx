import type { Metadata, Viewport } from "next";
import { Geist, Playfair_Display, Special_Elite } from "next/font/google";
import { ThemeProvider } from "next-themes";
import "./globals.css";

const defaultUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : "http://localhost:3000";

const title = "Uno Miente — ¿Quién se robó los tokens de Navidad?";
const description =
  "Noir navideño en la CDMX: resuelve el robo de los tokens con tres detectives IA. Uno de ellos encubre al ladrón.";

export const metadata: Metadata = {
  metadataBase: new URL(defaultUrl),
  title,
  description,
  applicationName: "Uno Miente",
  openGraph: {
    title,
    description,
    siteName: "Uno Miente",
    locale: "es_MX",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
  },
};

export const viewport: Viewport = {
  themeColor: "#0b0a09",
};

const geistSans = Geist({
  variable: "--font-geist-sans",
  display: "swap",
  subsets: ["latin"],
});

// Noir display serif (titles) + typewriter (case files, chat meta).
const noirDisplay = Playfair_Display({
  variable: "--font-noir-display",
  display: "swap",
  subsets: ["latin"],
  weight: ["700", "900"],
  style: ["normal", "italic"],
});

const noirType = Special_Elite({
  variable: "--font-noir-type",
  display: "swap",
  subsets: ["latin"],
  weight: "400",
});

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body
        className={`${geistSans.className} ${geistSans.variable} ${noirDisplay.variable} ${noirType.variable} antialiased`}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem
          disableTransitionOnChange
        >
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
