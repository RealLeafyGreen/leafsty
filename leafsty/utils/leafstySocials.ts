export interface SocialPlatformDef {
  key: string;
  label: string;
  placeholder: string;
  prefix: string;
  badgeStyle: string;
}

export const SOCIAL_PLATFORMS: Array<{
  key: string;
  label: string;
  placeholder: string;
}> = [
  { key: "github", label: "GitHub", placeholder: "GitHub username" },
  { key: "twitter", label: "X / Twitter", placeholder: "X / Twitter @handle" },
  { key: "youtube", label: "YouTube", placeholder: "YouTube @channel" },
  { key: "twitch", label: "Twitch", placeholder: "Twitch username" },
  { key: "tiktok", label: "TikTok", placeholder: "TikTok @username" },
  { key: "instagram", label: "Instagram", placeholder: "Instagram @username" },
  { key: "discord", label: "Discord", placeholder: "Discord username" },
  { key: "steam", label: "Steam", placeholder: "Steam ID / vanity URL" },
  { key: "xbox", label: "Xbox", placeholder: "Xbox Gamertag" },
  { key: "playstation", label: "PlayStation", placeholder: "PSN Online ID" },
  { key: "nintendo", label: "Nintendo", placeholder: "Switch Friend Code" },
  { key: "roblox", label: "Roblox", placeholder: "Roblox username" },
  { key: "minecraft", label: "Minecraft", placeholder: "Minecraft IGN" },
  { key: "spotify", label: "Spotify", placeholder: "Spotify profile URL" },
  { key: "soundcloud", label: "SoundCloud", placeholder: "SoundCloud @user" },
  { key: "reddit", label: "Reddit", placeholder: "Reddit u/username" },
  { key: "bluesky", label: "Bluesky", placeholder: "Bluesky handle (.bsky.social)" },
  { key: "threads", label: "Threads", placeholder: "Threads @username" },
  { key: "linkedin", label: "LinkedIn", placeholder: "LinkedIn username" },
  { key: "website", label: "Website", placeholder: "Website URL (https://...)" },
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
