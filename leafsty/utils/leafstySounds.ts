let activeRingAudio: HTMLAudioElement | null = null;
let activeRingMode: "ontab" | "offtab" | null = null;
let ringVisibilityCleanup: (() => void) | null = null;

let preloadedOnTab: HTMLAudioElement | null = null;
let preloadedOffTab: HTMLAudioElement | null = null;
let audioUnlocked = false;

export function isSoundEnabled(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const prefs = JSON.parse(localStorage.getItem("leafsty_app_prefs") || "{}");
    return prefs.soundEffects !== false;
  } catch {
    return true;
  }
}

export function initLeafstyAudioUnlock() {
  if (typeof window === "undefined" || audioUnlocked) return;

  preloadedOnTab = new Audio("/sounds/ringtone.wav");
  preloadedOnTab.preload = "auto";
  preloadedOnTab.loop = true;

  preloadedOffTab = new Audio("/sounds/offtabringtone.wav");
  preloadedOffTab.preload = "auto";
  preloadedOffTab.loop = true;

  const unlock = () => {
    if (audioUnlocked) return;
    audioUnlocked = true;

    for (const el of [preloadedOnTab, preloadedOffTab]) {
      if (!el) continue;
      const prevVol = el.volume;
      el.volume = 0;
      el.play()
        .then(() => {
          el.pause();
          el.currentTime = 0;
          el.volume = prevVol;
        })
        .catch(() => {
          el.volume = prevVol;
        });
    }

    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
  };

  window.addEventListener("pointerdown", unlock, { passive: true });
  window.addEventListener("keydown", unlock, { passive: true });
}

if (typeof window !== "undefined") {
  initLeafstyAudioUnlock();
}

export function playSoundFile(
  fileName: string,
  options?: { loop?: boolean; volume?: number }
): HTMLAudioElement | null {
  if (typeof window === "undefined" || !isSoundEnabled()) return null;
  try {
    const src = fileName.startsWith("/") ? fileName : `/sounds/${fileName}`;
    const audio = new Audio(src);
    audio.loop = Boolean(options?.loop);
    audio.volume = options?.volume ?? 0.85;
    audio.play().catch(() => {});
    return audio;
  } catch {
    return null;
  }
}

function isUserOffTab(): boolean {
  if (typeof document === "undefined") return false;
  return document.hidden || !document.hasFocus();
}

export function startRingtone(
  onTabFile = "ringtone.wav",
  offTabFile = "offtabringtone.wav"
) {
  stopRingtone();
  if (typeof window === "undefined" || !isSoundEnabled()) return;
  initLeafstyAudioUnlock();

  const syncRingAudio = () => {
    const mode: "ontab" | "offtab" = isUserOffTab() ? "offtab" : "ontab";
    if (activeRingAudio && activeRingMode === mode) return;

    if (activeRingAudio) {
      try {
        activeRingAudio.pause();
        activeRingAudio.currentTime = 0;
      } catch {}
    }

    activeRingMode = mode;
    const el =
      mode === "offtab"
        ? preloadedOffTab || new Audio(`/sounds/${offTabFile}`)
        : preloadedOnTab || new Audio(`/sounds/${onTabFile}`);

    el.loop = true;
    el.volume = 0.85;
    el.currentTime = 0;
    el.play().catch(() => {});
    activeRingAudio = el;
  };

  syncRingAudio();

  document.addEventListener("visibilitychange", syncRingAudio);
  window.addEventListener("focus", syncRingAudio);
  window.addEventListener("blur", syncRingAudio);

  ringVisibilityCleanup = () => {
    document.removeEventListener("visibilitychange", syncRingAudio);
    window.removeEventListener("focus", syncRingAudio);
    window.removeEventListener("blur", syncRingAudio);
  };
}

export function stopRingtone() {
  if (ringVisibilityCleanup) {
    ringVisibilityCleanup();
    ringVisibilityCleanup = null;
  }
  if (activeRingAudio) {
    try {
      activeRingAudio.pause();
      activeRingAudio.currentTime = 0;
    } catch {}
    activeRingAudio = null;
  }
  activeRingMode = null;
}
