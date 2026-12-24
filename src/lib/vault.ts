import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

// Le code du coffre est haché avec scrypt (jamais stocké ni journalisé en clair).
// L'état « déverrouillé » est un cookie httpOnly signé (HMAC), valable 10 minutes.
// Important : ce mécanisme contrôle l'accès depuis l'application ; il ne chiffre pas les fichiers.

export const VAULT_COOKIE = "vault_unlock";
export const VAULT_TTL_SECONDS = 10 * 60;
export const MAX_ATTEMPTS = 5;
export const LOCK_MINUTES = 5;
export const MIN_CODE_LENGTH = 6;

export function hashCode(code: string, salt = randomBytes(16).toString("hex")) {
  const hash = scryptSync(code, salt, 64).toString("hex");
  return { hash, salt };
}

export function verifyCode(code: string, salt: string, expectedHash: string) {
  const got = Buffer.from(scryptSync(code, salt, 64).toString("hex"));
  const want = Buffer.from(expectedHash);
  return got.length === want.length && timingSafeEqual(got, want);
}

function secret() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("Clé serveur manquante");
  return key;
}

const sign = (payload: string) => createHmac("sha256", secret()).update(`vault:${payload}`).digest("hex");

export async function setUnlocked(userId: string) {
  const exp = Math.floor(Date.now() / 1000) + VAULT_TTL_SECONDS;
  const payload = `${userId}.${exp}`;
  (await cookies()).set(VAULT_COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: VAULT_TTL_SECONDS,
  });
}

export async function clearUnlocked() {
  (await cookies()).delete(VAULT_COOKIE);
}

export async function isUnlocked(userId: string) {
  const raw = (await cookies()).get(VAULT_COOKIE)?.value;
  if (!raw) return false;
  const [uid, exp, mac] = raw.split(".");
  if (!uid || !exp || !mac || uid !== userId) return false;
  if (Number(exp) < Date.now() / 1000) return false;
  const want = Buffer.from(sign(`${uid}.${exp}`));
  const got = Buffer.from(mac);
  return want.length === got.length && timingSafeEqual(want, got);
}
