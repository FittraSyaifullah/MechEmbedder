import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MechEmbedder",
  description: "Embed mechanical engineering documents into Supabase vector storage",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
