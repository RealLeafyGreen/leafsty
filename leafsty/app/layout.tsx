import type { Metadata } from "next";
import "./globals.css";
import LeafstyContextMenu from "../components/LeafstyContextMenu";
import LeafstyOfflineManager from "../components/LeafstyOfflineManager";
import LeafstyUpdateNotifier from "../components/LeafstyUpdateNotifier";
import { DiscordContextProvider } from "../types/DiscordContext";

export const metadata: Metadata = {
  title: "Leafsty",
  description: "End-to-End Encrypted Chat, Servers & Communities",
  icons: {
    icon: [
      { url: "/favicon.png?v=2", type: "image/png" },
    ],
    shortcut: ["/favicon.png?v=2"],
    apple: [{ url: "/favicon.png?v=2", type: "image/png" }],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
                <DiscordContextProvider>
          <LeafstyOfflineManager />
          <LeafstyUpdateNotifier />
          {children}
        </DiscordContextProvider>
        <LeafstyUpdateNotifier />
      </body>
    </html>
  );
}
