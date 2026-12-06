import { platformNav as sharedPlatformNav } from "../../_lib/nav-groups";

export function platformNav(
  active:
    | "overview"
    | "tenants"
    | "requests"
    | "health"
    | "jobs"
    | "storage"
    | "audit"
    | "plans"
    | "settings",
  newRequests = 0,
) {
  const groups = sharedPlatformNav(active);
  if (newRequests > 0) {
    return groups.map((g) => ({
      ...g,
      items: g.items.map((item) =>
        item.href === "/platform/requests"
          ? { ...item, badge: String(newRequests) }
          : item,
      ),
    }));
  }
  return groups;
}
