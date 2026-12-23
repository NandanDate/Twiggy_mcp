import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Hanken_Grotesk, JetBrains_Mono } from "next/font/google";
import "./globals.css";

// Body: Hanken Grotesk. Headings and brand: Bricolage Grotesque. Codes and tool names only: JetBrains Mono.
const body = Hanken_Grotesk({ variable: "--font-body", subsets: ["latin"] });
const display = Bricolage_Grotesque({ variable: "--font-display", subsets: ["latin"] });
const code = JetBrains_Mono({ variable: "--font-code", subsets: ["latin"], weight: ["400", "600"] });

export const metadata: Metadata = {
  title: "Twiggy Genie",
  description: "Order food from any AI assistant, over MCP.",
};

export const viewport: Viewport = { themeColor: "#e0242b" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${body.variable} ${display.variable} ${code.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
