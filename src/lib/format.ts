import { localeOf, type Lang } from "@/lib/i18n";

export function formatSize(bytes: number) {
  if (bytes < 1000) return `${bytes} o`;
  const units = ["Ko", "Mo", "Go"];
  let v = bytes;
  let i = -1;
  do {
    v /= 1000;
    i++;
  } while (v >= 1000 && i < units.length - 1);
  return `${v.toFixed(v >= 100 ? 0 : 1).replace(".", ",")} ${units[i]}`;
}

export function formatDate(iso: string, lang: Lang = "fr") {
  return new Date(iso).toLocaleDateString(localeOf[lang], { day: "2-digit", month: "short", year: "numeric" });
}

export function formatDateTime(iso: string, lang: Lang = "fr") {
  return new Date(iso).toLocaleString(localeOf[lang], {
    day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
}
