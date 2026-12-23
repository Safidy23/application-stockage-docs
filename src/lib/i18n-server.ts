import { cookies } from "next/headers";
import { isLang, tr, type Key, type Lang } from "@/lib/i18n";

export type Theme = "dark" | "light";

export async function getLang(): Promise<Lang> {
  const v = (await cookies()).get("lang")?.value;
  return isLang(v) ? v : "fr";
}

export async function getTheme(): Promise<Theme> {
  return (await cookies()).get("theme")?.value === "light" ? "light" : "dark";
}

export async function getT() {
  const lang = await getLang();
  return { lang, t: (k: Key) => tr(lang, k) };
}
