// Message verrouillé par un code : chiffré dans le navigateur de l'expéditeur (AES-256-GCM,
// clé dérivée du code par PBKDF2). Le serveur ne voit ni le texte ni le code.
const PREFIX = "enc1:";
const ITER = 150_000;
export const MAX_LOCKED_CHARS = 700;

export const isLocked = (body: string) => body.startsWith(PREFIX);

const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function keyFrom(code: string, salt: Uint8Array) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(code), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: salt as BufferSource, iterations: ITER, hash: "SHA-256" },
    base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

export async function lockText(text: string, code: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await keyFrom(code, salt);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(text)));
  const all = new Uint8Array(28 + ct.length);
  all.set(salt, 0); all.set(iv, 16); all.set(ct, 28);
  return PREFIX + b64(all);
}

// Renvoie null si le code est faux.
export async function unlockText(body: string, code: string) {
  try {
    const all = unb64(body.slice(PREFIX.length));
    const key = await keyFrom(code, all.slice(0, 16));
    const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: all.slice(16, 28) }, key, all.slice(28));
    return new TextDecoder().decode(pt);
  } catch { return null; }
}
