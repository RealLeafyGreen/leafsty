let activeRingAudio: HTMLAudioElement | null = null;
let activeRingMode: "ontab" | "offtab" | null = null;
let ringVisibilityCleanup: (() => void) | null = null;

export function isSoundEnabled(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const prefs = JSON.parse(localStorage.getItem("leafsty_app_prefs") || "{}");
    return prefs.soundEffects !== false;
  } catch {
    return true;
  }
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
    const fileToPlay = mode === "offtab" ? offTabFile : onTabFile;
    activeRingAudio = playSoundFile(fileToPlay, { loop: true, volume: 0.85 });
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
