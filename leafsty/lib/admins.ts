export const LEAFSTY_ADMIN_IDS = new Set<string>([
  "realleafygreen",
  "leafygreen",
  "lock",
  "jomkos",
  "lockjr",
  "testuser",
]);

export const ADMIN_USER_IDS = LEAFSTY_ADMIN_IDS;

const RUNTIME_MOD_IDS = new Set<string>();
const MODS_STORAGE_KEY = "leafsty_runtime_mods_v1";

function hydrateRuntimeModsFromStorage() {
  if (typeof window === "undefined") return;
  try {
    const saved = JSON.parse(localStorage.getItem(MODS_STORAGE_KEY) || "[]");
    if (Array.isArray(saved)) {
      for (const id of saved) {
        if (id) RUNTIME_MOD_IDS.add(String(id).trim().toLowerCase());
      }
    }
  } catch {}
}

export function registerRuntimeMods(ids: string[]) {
  RUNTIME_MOD_IDS.clear();
  for (const id of ids) {
    const clean = String(id || "").trim().toLowerCase();
    if (clean) RUNTIME_MOD_IDS.add(clean);
  }
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(
        MODS_STORAGE_KEY,
        JSON.stringify(Array.from(RUNTIME_MOD_IDS))
      );
    } catch {}
  }
}

export function isLeafstyAdmin(
  userId?: string | null,
  userObj?: any
): boolean {
  hydrateRuntimeModsFromStorage();
  if (userObj?.isMod || userObj?.custom?.isMod) return true;
  if (!userId) return false;
  const clean = String(userId).trim().toLowerCase();
  return LEAFSTY_ADMIN_IDS.has(clean) || RUNTIME_MOD_IDS.has(clean);
}
