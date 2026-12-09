import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "@/styles/globals.css";
import { DirectionProvider } from "@/components/foundations/direction/direction";
import { Toaster } from "@/components/base/toast/toast";
import { cx } from "@/utils/cx";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono-source",
  display: "swap",
});

export const metadata: Metadata = {
  title: "SHAD — The Straits Heritage Asset Digitizer",
  description:
    "Autonomous Gemini 4 Vision cultural archivist and design-token pipeline for Peranakan Majolica tiles and Straits Batik geometry.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en-US"
      dir="ltr"
      suppressHydrationWarning
      className={cx(
        inter.variable,
        jetbrainsMono.variable,
        "h-full bg-background-full font-sans antialiased",
      )}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("boardui:theme");if(t==="dark")document.documentElement.classList.add("dark");var f=localStorage.getItem("shad:font-scale");if(f==="sm"||f==="md"||f==="lg"||f==="xl")document.documentElement.dataset.fontScale=f;}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-full bg-background-full text-text-primary">
        <DirectionProvider locale="en-US">
          {children}
          <Toaster />
        </DirectionProvider>
      </body>
    </html>
  );
}
