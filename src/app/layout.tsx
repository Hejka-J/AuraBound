import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AuraBound — Prototype",
  description: "Hot-seat prototype for the AuraBound trading card game",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="h-full overflow-hidden">{children}</body>
    </html>
  );
}
