// The single place that says who can do what in the admin. Pure (no server imports), so the browser shell and the API routes share it.
// Routes ask for a NAMED permission ("orders.ship"); screens ask which tab a role may open. Nothing else decides access.

export const ROLES = ["owner", "manager", "packer", "support", "staff"] as const;
export type Role = (typeof ROLES)[number];
/** Roles that can be handed out in the Team screen. "staff" is the old catch-all role: it still works but is no longer offered. */
export const ASSIGNABLE: Role[] = ["owner", "manager", "packer", "support"];

export const PERMISSIONS = [
  "dashboard.view",
  "orders.view", "orders.ship", "orders.manage", "orders.markpaid", "orders.refund",
  "inventory.view", "inventory.edit",
  "products.manage", "coupons.manage",
  "returns.manage", "messages.manage", "reviews.manage",
  "customers.view", "customers.edit",
  "reports.view", "activity.view",
  "finance.export", "settings.manage", "team.manage",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

// Things a manager can never do (owner only): the Team page, shop Settings, GST/finance exports.
const OWNER_ONLY: Permission[] = ["team.manage", "settings.manage", "finance.export"];

const PACKER: Permission[] = ["orders.view", "orders.ship", "inventory.view"];
const SUPPORT: Permission[] = ["orders.view", "returns.manage", "messages.manage", "reviews.manage", "customers.view"];
const GRANTS: Record<Role, readonly Permission[]> = {
  owner: PERMISSIONS,
  manager: PERMISSIONS.filter((p) => !OWNER_ONLY.includes(p)),
  packer: PACKER,
  support: SUPPORT,
  staff: [...new Set([...PACKER, ...SUPPORT])], // old rows: packer and support together
};

export const normalizeRole = (r: unknown): Role => (typeof r === "string" && (ROLES as readonly string[]).includes(r) ? (r as Role) : "staff");

/**
 * Can this role do this? A name that is not in the list above (a screen added later) is open to owners and managers only,
 * so a new feature is never exposed to a packer by accident. To open a new feature to other roles, reuse an existing name.
 */
export function can(role: Role, perm: string): boolean {
  if (role === "owner") return true;
  if ((PERMISSIONS as readonly string[]).includes(perm)) return GRANTS[role]?.includes(perm as Permission) ?? false;
  return role === "manager";
}

/** Which permission opens each admin tab. Tabs not listed here (new ones) are owner and manager only. */
export const TAB_PERMISSION: Record<string, Permission> = {
  dashboard: "dashboard.view", orders: "orders.view", pack: "orders.ship", manual: "orders.manage", returns: "returns.manage",
  customers: "customers.view", inventory: "inventory.view", products: "products.manage", coupons: "coupons.manage",
  reviews: "reviews.manage", messages: "messages.manage", reports: "reports.view", activity: "activity.view",
  shipping: "settings.manage", settings: "settings.manage", setup: "settings.manage", team: "team.manage",
  gst: "finance.export", settlements: "finance.export",
};
export const tabAllowed = (role: Role, tab: string) => can(role, TAB_PERMISSION[tab] ?? `tab.${tab}`);

/** Managers can refund up to a limit; owners any amount; nobody else. */
export const DEFAULT_MANAGER_REFUND_LIMIT_PAISE = 500_000; // Rs 5,000
export function mayRefund(role: Role, amountPaise: number, managerLimitPaise = DEFAULT_MANAGER_REFUND_LIMIT_PAISE): boolean {
  if (!can(role, "orders.refund")) return false;
  return role === "owner" || amountPaise <= managerLimitPaise;
}

/** Short, plain descriptions for the Team screen. */
export const ROLE_INFO: Record<Role, { label: string; text: string }> = {
  owner: { label: "Owner", text: "Everything, including Team, Settings, GST exports and refunds of any size." },
  manager: { label: "Manager", text: "Runs the shop day to day: orders, products, stock, customers, reports. Cannot open Team, Settings or finance exports, and refunds are capped at a limit you set." },
  packer: { label: "Packer", text: "Sees orders and the pack list, and ships them. Can look at stock. Nothing else." },
  support: { label: "Support", text: "Reads orders and customers, handles returns, messages and reviews." },
  staff: { label: "Staff (older role)", text: "Same as Packer and Support together. Pick a more specific role when you can." },
};

/** Owners are protected: the last one cannot be demoted, switched off or removed. `fixed` are the ADMIN_EMAILS owners (cannot be edited here). */
export function leavesNoOwner(fixed: string[], members: { email: string; role: string; active: boolean }[], target: string, change: { role?: string; active?: boolean; remove?: boolean }): boolean {
  if (fixed.length > 0) return false;
  const t = target.toLowerCase();
  if (!members.some((m) => m.email.toLowerCase() === t && m.active && m.role === "owner")) return false; // not an owner: nothing to protect
  const after = members.filter((m) => m.active && m.role === "owner" && !(m.email.toLowerCase() === t && (change.remove || change.active === false || (change.role !== undefined && change.role !== "owner"))));
  return after.length === 0;
}
