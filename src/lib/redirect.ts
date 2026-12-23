// N'accepte que les chemins internes (évite les redirections ouvertes vers un autre site).
export function safeNext(value: string | string[] | undefined, fallback = "/dashboard") {
  const v = Array.isArray(value) ? value[0] : value;
  if (!v || !v.startsWith("/") || v.startsWith("//") || v.includes("\\")) return fallback;
  return v;
}

export function withNext(path: string, next: string) {
  return next === "/dashboard" ? path : `${path}?next=${encodeURIComponent(next)}`;
}
