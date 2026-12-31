import type { Metadata } from "next";
import "./globals.css";
import LeafstyOfflineManager from "../components/LeafstyOfflineManager";
import LeafstyUpdateNotifier from "../components/LeafstyUpdateNotifier";
import { DiscordContextProvider } from "../types/DiscordContext";
import TwemojiGlobalParser from "@/components/TwemojiGlobalParser";

export const metadata: Metadata = {
  title: "Leafsty",
  description: "End-to-End Encrypted Chat, Servers & Communities",
  icons: {
    icon: [{ url: "/favicon.ico?v=6" }],
    shortcut: ["/favicon.ico?v=6"],
    apple: [{ url: "/favicon.ico?v=6" }],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="icon" href="/favicon.png?v=3" type="image/png" />
        <link rel="shortcut icon" href="/favicon.png?v=3" type="image/png" />
        <link rel="apple-touch-icon" href="/favicon.png?v=3" />
      </head>
      <body>
        <DiscordContextProvider>
          <LeafstyOfflineManager />
          <LeafstyUpdateNotifier />
          <TwemojiGlobalParser />
          {children}
        </DiscordContextProvider>
      </body>
    </html>
  );
}