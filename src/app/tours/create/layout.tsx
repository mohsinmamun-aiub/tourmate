import type { Metadata } from "next";

export const metadata: Metadata = { title: "Plan a trip" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
