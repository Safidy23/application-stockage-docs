import { createCipheriv, createDecipheriv, hkdfSync, randomBytes, scryptSync } from "node:crypto";

// Chiffrement des documents échangés : AES-256-GCM par blocs de 64 Kio, clé aléatoire par transfert.
// La clé du transfert est elle-même chiffrée avec une clé maître serveur (TRANSFER_SECRET, sinon dérivée
// de la clé secrète Supabase). C'est un chiffrement au repos géré par le serveur, pas de bout en bout.
const CHUNK = 64 * 1024;
const TAG = 16;

function master() {
  const secret = process.env.TRANSFER_SECRET ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw new Error("Clé de chiffrement manquante");
  return Buffer.from(hkdfSync("sha256", secret, "safebox", "transfer-master-v1", 32));
}

function nonce(i: number) {
  const n = Buffer.alloc(12);
  n.writeBigUInt64BE(BigInt(i), 4);
  return n;
}

export function newKey() {
  return randomBytes(32);
}

export function wrapKey(key: Buffer) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", master(), iv);
  const ct = Buffer.concat([c.update(key), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), ct]).toString("base64");
}

export function unwrapKey(wrapped: string) {
  const b = Buffer.from(wrapped, "base64");
  const d = createDecipheriv("aes-256-gcm", master(), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]);
}

export function encrypt(data: Buffer, key: Buffer) {
  const out: Buffer[] = [];
  let i = 0;
  let off = 0;
  do {
    const end = Math.min(off + CHUNK, data.length);
    const c = createCipheriv("aes-256-gcm", key, nonce(i));
    c.setAAD(Buffer.from([end >= data.length ? 1 : 0])); // bloc final : empêche la troncature
    out.push(c.update(data.subarray(off, end)), c.final(), c.getAuthTag());
    off = end;
    i++;
  } while (off < data.length);
  return Buffer.concat(out);
}

function decryptChunk(enc: Buffer, off: number, i: number, key: Buffer) {
  const end = Math.min(off + CHUNK + TAG, enc.length);
  const d = createDecipheriv("aes-256-gcm", key, nonce(i));
  d.setAAD(Buffer.from([end >= enc.length ? 1 : 0]));
  d.setAuthTag(enc.subarray(end - TAG, end));
  return { plain: Buffer.concat([d.update(enc.subarray(off, end - TAG)), d.final()]), end };
}

export function decrypt(enc: Buffer, key: Buffer) {
  const out: Buffer[] = [];
  for (let off = 0, i = 0; off < enc.length; i++) {
    const r = decryptChunk(enc, off, i, key);
    out.push(r.plain);
    off = r.end;
  }
  return Buffer.concat(out);
}

// Lecture en flux : la réponse n'est pas limitée par la taille maximale d'une réponse non streamée.
export function decryptStream(enc: Buffer, key: Buffer) {
  let off = 0;
  let i = 0;
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      if (off >= enc.length) return controller.close();
      try {
        const r = decryptChunk(enc, off, i++, key);
        off = r.end;
        controller.enqueue(new Uint8Array(r.plain));
      } catch (e) {
        controller.error(e);
      }
    },
  });
}


// Document verrouillé par un code : la clé du transfert est chiffrée avec une clé dérivée du code
// (scrypt) au lieu de la clé serveur. Le code n'est jamais stocké : sans lui, personne ne peut déchiffrer.
const PW = "pw1:";
export const isCodeWrapped = (w: string) => w.startsWith(PW);

export function wrapKeyWithCode(key: Buffer, code: string) {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", scryptSync(code, salt, 32), iv);
  const ct = Buffer.concat([c.update(key), c.final()]);
  return PW + Buffer.concat([salt, iv, c.getAuthTag(), ct]).toString("base64");
}

// Renvoie null si le code est faux.
export function unwrapKeyWithCode(wrapped: string, code: string) {
  try {
    const b = Buffer.from(wrapped.slice(PW.length), "base64");
    const d = createDecipheriv("aes-256-gcm", scryptSync(code, b.subarray(0, 16), 32), b.subarray(16, 28));
    d.setAuthTag(b.subarray(28, 44));
    return Buffer.concat([d.update(b.subarray(44)), d.final()]);
  } catch { return null; }
}
