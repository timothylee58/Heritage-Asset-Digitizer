import type { Metadata } from "next";
import { Squada_One } from "next/font/google";
import "@/styles/globals.css";
import { DirectionProvider } from "@/components/foundations/direction/direction";
import { Toaster } from "@/components/base/toast/toast";
import { cx } from "@/utils/cx";

const squadaOne = Squada_One({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-inter",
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
      className={cx(squadaOne.variable, "h-full bg-background-full font-sans antialiased")}
    >
      <body className="min-h-full bg-background-full text-text-primary">
        <DirectionProvider locale="en-US">
          {children}
          <Toaster />
        </DirectionProvider>
      </body>
    </html>
  );
}
