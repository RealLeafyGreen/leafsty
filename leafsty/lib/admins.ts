export const LEAFSTY_ADMIN_IDS = new Set<string>([
    "realleafygreen",
    "leafygreen",
    "lock",
    "jomkos",
    "lockjr"
  ]);
  
  export const ADMIN_USER_IDS = LEAFSTY_ADMIN_IDS;
  
  export function isLeafstyAdmin(userId?: string | null): boolean {
    if (!userId) return false;
    return LEAFSTY_ADMIN_IDS.has(String(userId).trim().toLowerCase());
  }
  