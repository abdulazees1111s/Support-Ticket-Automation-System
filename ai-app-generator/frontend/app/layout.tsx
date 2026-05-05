import "./globals.css";
import type { Metadata } from "next";
import { LocaleProvider } from "@/components/LocaleProvider";

export const metadata: Metadata = {
  title: "AI App Generator",
  description: "Config-driven dynamic app runtime"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <LocaleProvider>{children}</LocaleProvider>
      </body>
    </html>
  );
}
