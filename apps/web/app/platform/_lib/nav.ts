export function platformNav(active: "overview" | "requests" | "settings", newRequests = 0) {
  return [
    {
      title: "Platform",
      items: [
        { href: "/platform", label: "Overview", active: active === "overview" },
        { href: "/platform/requests", label: "Contact inbox", active: active === "requests", badge: newRequests > 0 ? String(newRequests) : undefined },
        { href: "/platform/settings", label: "Settings", active: active === "settings" },
      ],
    },
  ];
}
