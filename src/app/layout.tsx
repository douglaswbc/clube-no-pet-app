import type { Metadata, Viewport } from "next";
import { Quicksand, Open_Sans } from "next/font/google";
import "./globals.css";
import { getLegalSettings } from "@/lib/legal";
import { resolveSiteUrl } from "@/lib/site";
import AppToasts from "@/components/AppToasts";
import ConfirmDialog from "@/components/ConfirmDialog";

const quicksand = Quicksand({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-quicksand",
  display: "swap",
});

const openSans = Open_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-open-sans",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getLegalSettings();
  const siteUrl = resolveSiteUrl(settings);
  return {
    metadataBase: new URL(siteUrl),
    title: "Clube Nó Pet App — por Ateliê Nó Pet",
    description:
      "O espaço exclusivo para tutores de cães e gatos: RG Oficial Pet, lembretes de saúde com notificações, guia de passeio positivo e receitas naturais.",
    manifest: "/manifest.json",
    appleWebApp: {
      capable: true,
      statusBarStyle: "default",
      title: "Clube Nó Pet",
    },
    icons: {
      icon: [
        { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
        { url: "/icons/icon-512x512.png", sizes: "512x512", type: "image/png" },
      ],
      apple: [
        { url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
      ],
    },
  };
}

export const viewport: Viewport = {
  themeColor: "#C86432",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" data-scroll-behavior="smooth" className={`${quicksand.variable} ${openSans.variable}`}>
      <body className="min-h-screen bg-[#FAF7F2] text-[#533827] antialiased selection:bg-[#DF8A58]/30">
        {children}
        <AppToasts />
        <ConfirmDialog />
      </body>
    </html>
  );
}
