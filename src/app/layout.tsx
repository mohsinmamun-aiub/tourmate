import type { Metadata } from "next";
import { Anek_Bangla } from "next/font/google";
import AuthProvider from "@/components/AuthProvider";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import "./globals.css";

// Covers Bangla and the ৳ sign as well as Latin.
const anek = Anek_Bangla({
  variable: "--font-anek",
  subsets: ["latin", "bengali"],
  axes: ["wdth"],
});

export const metadata: Metadata = {
  title: { default: "TourMate BD: group trips for students", template: "%s | TourMate BD" },
  description:
    "Find verified university and college students to travel with, and split the cost of trips around Bangladesh.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${anek.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <a
          href="#content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-60 focus:bg-surface focus:p-3"
        >
          Skip to content
        </a>
        <AuthProvider>
          <Navbar />
          <main id="content" className="flex-1">
            {children}
          </main>
          <Footer />
        </AuthProvider>
      </body>
    </html>
  );
}
