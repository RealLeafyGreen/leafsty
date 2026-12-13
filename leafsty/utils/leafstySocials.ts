export interface SocialPlatformDef {
  key: string;
  label: string;
  placeholder: string;
  prefix: string;
  badgeStyle: string;
}

export interface LeafstySocialPlatform {
  key: string;
  label: string;
  placeholder: string;
  prefix?: string;
  baseUrl?: string;
}

export const LEAFSTY_SOCIAL_PLATFORMS: LeafstySocialPlatform[] = [
  { key: "github", label: "GitHub", placeholder: "GitHub username", baseUrl: "https://github.com" },
  { key: "twitter", label: "X / Twitter", placeholder: "X / Twitter @handle", baseUrl: "https://x.com" },
  { key: "youtube", label: "YouTube", placeholder: "YouTube @channel", baseUrl: "https://youtube.com/@" },
  { key: "twitch", label: "Twitch", placeholder: "Twitch username", baseUrl: "https://twitch.tv/" },
  { key: "tiktok", label: "TikTok", placeholder: "TikTok @username", baseUrl: "https://tiktok.com@" },
  { key: "instagram", label: "Instagram", placeholder: "Instagram @username", baseUrl: "https://instagram.com/" },
  { key: "discord", label: "Discord", placeholder: "Discord username" },
  { key: "steam", label: "Steam", placeholder: "Steam ID / vanity URL", baseUrl: "https://steamcommunity.com" },
  { key: "xbox", label: "Xbox", placeholder: "Xbox Gamertag" },
  { key: "playstation", label: "PlayStation", placeholder: "PSN Online ID" },
  { key: "nintendo", label: "Nintendo", placeholder: "Switch Friend Code" },
  { key: "roblox", label: "Roblox", placeholder: "Roblox username", baseUrl: "https://roblox.com/users/" },
  { key: "minecraft", label: "Minecraft", placeholder: "Minecraft IGN", baseUrl: "https://namemc.com/" },
  { key: "spotify", label: "Spotify", placeholder: "Spotify profile URL" },
  { key: "soundcloud", label: "SoundCloud", placeholder: "SoundCloud @user", baseUrl: "https://soundcloud.com" },
  { key: "reddit", label: "Reddit", placeholder: "Reddit u/username", baseUrl: "https://reddit.com" },
  { key: "bluesky", label: "Bluesky", placeholder: "Bluesky handle (.bsky.social)", baseUrl: "https://bsky.app" },
  { key: "threads", label: "Threads", placeholder: "Threads @username", baseUrl: "https://threads.net@" },
  { key: "linkedin", label: "LinkedIn", placeholder: "LinkedIn username", baseUrl: "https://linkedin.com" },
  { key: "website", label: "Website", placeholder: "Website URL (https://...)" },
];

export const SOCIAL_PLATFORMS = LEAFSTY_SOCIAL_PLATFORMS;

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
