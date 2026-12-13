export const STARTING_LEAFS = 100;

export function getInitialLeafs(user: any): number {
  if (typeof user?.leafs === "number") return user.leafs;
  if (typeof user?.custom?.leafs === "number") return user.custom.leafs;
  return STARTING_LEAFS;
}