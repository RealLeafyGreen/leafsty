export interface ServerRolePermissions {
    admin?: boolean;
    manageChannels?: boolean;
    manageMessages?: boolean;
    kickBan?: boolean;
    mentionRoles?: boolean;
  }
  
  export interface LeafstyServerRole {
    id: string;
    name: string;
    color: string;
    icon?: string;
    hoist?: boolean;
    permissions?: ServerRolePermissions;
  }
  
  export function getMemberRoles(server: any, userId: string): LeafstyServerRole[] {
    if (!server || !userId) return [];
    const cleanId = userId.trim().toLowerCase();
    const assignedIds: string[] = Array.isArray(server?.memberRoles?.[cleanId])
      ? server.memberRoles[cleanId]
      : [];
    const allRoles: LeafstyServerRole[] = Array.isArray(server?.roles)
      ? server.roles
      : [];
    return allRoles.filter((r) => assignedIds.includes(r.id));
  }
  
  export function getMemberTopRole(
    server: any,
    userId: string
  ): LeafstyServerRole | null {
    const roles = getMemberRoles(server, userId);
    return roles[0] || null;
  }
  
  export function hasServerPermission(
    server: any,
    userId: string,
    perm: keyof ServerRolePermissions
  ): boolean {
    if (!server || !userId) return false;
    const cleanId = userId.trim().toLowerCase();
    if (String(server.ownerId || "").trim().toLowerCase() === cleanId) {
      return true;
    }
    const roles = getMemberRoles(server, cleanId);
    return roles.some(
      (r) => Boolean(r.permissions?.admin) || Boolean(r.permissions?.[perm])
    );
  }