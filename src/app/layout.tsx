import type { Metadata } from "next";
import { Space_Grotesk, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-space-grotesk",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jetbrains-mono",
});

export const metadata: Metadata = {
  title: "BlueprintAuditor VL — NVIDIA Nemotron × Nebius AI Engineering Verifier",
  description:
    "Multimodal engineering blueprint, BOM, and regulatory spec verifier powered by a 3-Tier NVIDIA Nemotron Cascade on Nebius Token Factory and Nebius AI Cloud Serverless GPUs.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${spaceGrotesk.variable} ${jetbrainsMono.variable} dark`}>
      <body className="min-h-screen bg-[#070B14] text-slate-100 antialiased selection:bg-[#76B900]/30 selection:text-white">
        {children}
      </body>
    </html>
  );
}
