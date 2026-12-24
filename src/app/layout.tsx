import type { Metadata, Viewport } from "next";
import "./globals.css";
import { PwaRegister } from "@/components/pwa-register";

export const metadata: Metadata = {
  title: "ZENX AI — Your unified AI workspace",
  description: "A secure workspace for ZenGPT, Broxy and Proxy.",
  applicationName: "ZENX AI",
  manifest: "/manifest.webmanifest",
};
export const viewport: Viewport = {
  themeColor: "#09090f",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}<PwaRegister /></body></html>;
}