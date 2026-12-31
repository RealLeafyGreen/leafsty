export interface LeafstyFontOption {
    id: string;
    name: string;
    family: string;
    url?: string; // Blob CDN URL for uploaded custom fonts
    isCustom?: boolean;
    sizeAdjust?: number;
  }
  
  export const BUILTIN_LEAFSTY_FONTS: LeafstyFontOption[] = [
    { id: "default", name: "Leafsty Default (Sans)", family: "inherit" },
    {
      id: "leafster",
      name: "Leafster (LeafyGreen Signature)",
      family: "Leafster",
      url: "/fonts/Leafster-Regular.ttf",
      sizeAdjust: 200,
    },
    {
      id: "mono",
      name: "Hacker Terminal (Mono)",
      family: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
    },
    {
      id: "rounded",
      name: "Cozy Rounded",
      family: "'Quicksand', 'Nunito', 'Varela Round', ui-rounded, sans-serif",
    },
    {
      id: "serif",
      name: "Classic Editorial (Serif)",
      family: "Georgia, Cambria, 'Times New Roman', Times, serif",
    },
  ];
  
  
  const ACTIVE_FONT_KEY = "leafsty_active_font_v1";
  const SAVED_FONTS_KEY = "leafsty_uploaded_fonts_v1";
  
  export function getSavedCustomFonts(): LeafstyFontOption[] {
    if (typeof window === "undefined") return [];
    try {
      const raw = JSON.parse(localStorage.getItem(SAVED_FONTS_KEY) || "[]");
      return Array.isArray(raw) ? raw : [];
    } catch {
      return [];
    }
  }
  
  export function saveCustomFontOption(font: LeafstyFontOption) {
    if (typeof window === "undefined") return;
    const existing = getSavedCustomFonts().filter((f) => f.id !== font.id);
    localStorage.setItem(SAVED_FONTS_KEY, JSON.stringify([font, ...existing]));
  }
  
  export function getActiveFont(): LeafstyFontOption {
    if (typeof window === "undefined") return BUILTIN_LEAFSTY_FONTS[0];
    try {
      const raw = JSON.parse(localStorage.getItem(ACTIVE_FONT_KEY) || "null");
      if (raw && raw.family) return raw;
    } catch {}
    return BUILTIN_LEAFSTY_FONTS[0];
  }
  
  export function applyLeafstyFont(font: LeafstyFontOption) {
    if (typeof window === "undefined") return;
    localStorage.setItem(ACTIVE_FONT_KEY, JSON.stringify(font));
  
    if (font.url) {
      const styleId = `leafsty-font-${font.id}`;
      let style = document.getElementById(styleId) as HTMLStyleElement | null;
      if (!style) {
        style = document.createElement("style");
        style.id = styleId;
        document.head.appendChild(style);
      }
      style.textContent = `
        @font-face {
          font-family: '${font.family}';
          src: url('${font.url}');
          font-display: swap;
        }
      `;
    }
  
    let activeStyle = document.getElementById(
      "leafsty-active-font-override"
    ) as HTMLStyleElement | null;
  
    document.documentElement.style.fontSize = "";
  
    if (font.family === "inherit") {
      if (activeStyle) activeStyle.remove();
      document.documentElement.style.removeProperty("--font-sans");
      document.body.style.fontFamily = "";
    } else {
      const resolvedStack =
        font.id === "mono" || font.id === "rounded" || font.id === "serif"
          ? font.family
          : `'${font.family}', ui-sans-serif, system-ui, sans-serif`;
  
      const isScaledCustom = Boolean(font.url) || font.id === "leafster";
  
      document.documentElement.style.setProperty("--font-sans", resolvedStack);
      document.body.style.fontFamily = resolvedStack;
  
      if (!activeStyle) {
        activeStyle = document.createElement("style");
        activeStyle.id = "leafsty-active-font-override";
        document.head.appendChild(activeStyle);
      }
      activeStyle.textContent = `
      main p,
      main input,
      main textarea,
      .leafsty-custom-font {
        font-family: ${resolvedStack} !important;
        letter-spacing: 0.01em;
      }
    `;
    }
  
    window.dispatchEvent(new CustomEvent("leafsty:font-changed", { detail: font }));
  }     