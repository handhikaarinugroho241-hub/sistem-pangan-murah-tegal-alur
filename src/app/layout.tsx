import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Sistem Pengelolaan dan Distribusi Pangan Murah Kelurahan Tegal Alur",
  description:
    "Platform terpusat pengelolaan dan distribusi pangan murah bersubsidi untuk 4 RPTRA Kelurahan Tegal Alur: Alur Anggrek, Alur Dahlia, Alur Flamboyan, dan Alur Kemuning.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className={`${inter.className} min-h-screen bg-slate-50 text-slate-900 antialiased`}>
        {children}
      </body>
    </html>
  );
}
