export interface SocialPlatformDef {
  key: string;
  label: string;
  placeholder: string;
  prefix: string;
  badgeStyle: string;
}

export const LEAFSTY_SOCIAL_PLATFORMS: SocialPlatformDef[] = [
  {
    key: "github",
    label: "GitHub",
    placeholder: "username",
    prefix: "https://github.com",
    badgeStyle: "bg-zinc-800/80 border-zinc-600/50 text-zinc-100",
  },
  {
    key: "youtube",
    label: "YouTube",
    placeholder: "@channel",
    prefix: "https://youtube.com@",
    badgeStyle: "bg-red-500/15 border-red-400/35 text-red-200",
  },
  {
    key: "discord",
    label: "Discord",
    placeholder: "username",
    prefix: "",
    badgeStyle: "bg-indigo-500/15 border-indigo-400/35 text-indigo-200",
  },
  {
    key: "twitter",
    label: "X",
    placeholder: "@handle",
    prefix: "https://x.com",
    badgeStyle: "bg-sky-500/15 border-sky-400/35 text-sky-200",
  },
  {
    key: "instagram",
    label: "Instagram",
    placeholder: "@username",
    prefix: "https://instagram.com",
    badgeStyle: "bg-pink-500/15 border-pink-400/35 text-pink-200",
  },
  {
    key: "tiktok",
    label: "TikTok",
    placeholder: "@username",
    prefix: "https://tiktok.com@",
    badgeStyle: "bg-fuchsia-500/15 border-fuchsia-400/35 text-fuchsia-200",
  },
  {
    key: "twitch",
    label: "Twitch",
    placeholder: "username",
    prefix: "https://twitch.tv",
    badgeStyle: "bg-purple-500/15 border-purple-400/35 text-purple-200",
  },
  {
    key: "spotify",
    label: "Spotify",
    placeholder: "profile or link",
    prefix: "https://spotify.com",
    badgeStyle: "bg-green-500/15 border-green-400/35 text-green-200",
  },
  {
    key: "steam",
    label: "Steam",
    placeholder: "custom id",
    prefix: "https://steamcommunity.com",
    badgeStyle: "bg-blue-500/15 border-blue-400/35 text-blue-200",
  },
  {
    key: "roblox",
    label: "Roblox",
    placeholder: "user id or link",
    prefix: "https://roblox.com",
    badgeStyle: "bg-slate-500/15 border-slate-400/35 text-slate-200",
  },
  {
    key: "xbox",
    label: "Xbox",
    placeholder: "Gamertag",
    prefix: "https://xbox.com",
    badgeStyle: "bg-green-600/15 border-green-400/35 text-green-200",
  },
  {
    key: "playstation",
    label: "PlayStation",
    placeholder: "PSN Online ID",
    prefix: "https://psnprofiles.com",
    badgeStyle: "bg-blue-600/15 border-blue-400/35 text-blue-200",
  },
  {
    key: "nintendo",
    label: "Nintendo",
    placeholder: "Nintendo username or SW code",
    prefix: "https://nintendo.com",
    badgeStyle: "bg-red-600/15 border-red-400/35 text-red-200",
  },
  {
    key: "epic",
    label: "Epic Games",
    placeholder: "Epic display name",
    prefix: "",
    badgeStyle: "bg-zinc-700/40 border-zinc-400/35 text-zinc-100",
  },
  {
    key: "riot",
    label: "Riot Games",
    placeholder: "Name#TAG",
    prefix: "",
    badgeStyle: "bg-rose-600/15 border-rose-400/35 text-rose-200",
  },
  {
    key: "battlenet",
    label: "Battle.net",
    placeholder: "Player#1234",
    prefix: "",
    badgeStyle: "bg-sky-600/15 border-sky-400/35 text-sky-200",
  },
  {
    key: "crunchyroll",
    label: "Crunchyroll",
    placeholder: "username or link",
    prefix: "https://crunchyroll.com",
    badgeStyle: "bg-orange-500/15 border-orange-400/35 text-orange-200",
  },
  {
    key: "reddit",
    label: "Reddit",
    placeholder: "u/username",
    prefix: "https://reddit.com",
    badgeStyle: "bg-orange-500/15 border-orange-400/35 text-orange-200",
  },
  {
    key: "bluesky",
    label: "Bluesky",
    placeholder: "handle.bsky.social",
    prefix: "https://bsky.app",
    badgeStyle: "bg-cyan-500/15 border-cyan-400/35 text-cyan-200",
  },
  {
    key: "linkedin",
    label: "LinkedIn",
    placeholder: "in/username",
    prefix: "https://linkedin.com",
    badgeStyle: "bg-blue-600/15 border-blue-400/35 text-blue-200",
  },
  {
    key: "website",
    label: "Website",
    placeholder: "realleafygreen.com",
    prefix: "https://",
    badgeStyle: "bg-emerald-500/15 border-emerald-400/35 text-emerald-200",
  },
];

export function resolveConnectedSocials(rawSocials?: Record<string, any>) {
  const src = rawSocials || {};
  return LEAFSTY_SOCIAL_PLATFORMS.map((p) => {
    const raw = String(src[p.key] || "")
      .trim()
      .replace(/^https?:\/\/youtube\.com@/i, "https://youtube.com@")
      .replace(/^https?:\/\/tiktok\.com@/i, "https://tiktok.com@");
    if (!raw) return null;

    const clean = raw.replace(/^(@|u\/|in\/|\/+)/, "");
    const normalizedPrefix =
      p.prefix && !p.prefix.endsWith("/") && !p.prefix.endsWith("@")
        ? `${p.prefix}/`
        : p.prefix;

    const href =
      raw.startsWith("http://") || raw.startsWith("https://")
        ? raw
        : normalizedPrefix
        ? `${normalizedPrefix}${clean}`
        : "";

    const value = href
      ? href.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")
      : raw;

    return {
      ...p,
      value,
      href,
    };
  }).filter(Boolean) as Array<
    SocialPlatformDef & { value: string; href: string }
  >;
}
