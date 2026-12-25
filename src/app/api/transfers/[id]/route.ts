import { createAdmin, createClient } from "@/lib/supabase/server";
import { decryptStream, isCodeWrapped, unwrapKey, unwrapKeyWithCode } from "@/lib/transfer-crypto";

export const dynamic = "force-dynamic";

// Téléchargement d'un document échangé : réservé à l'expéditeur et au destinataire, déchiffré à la volée.
// Un document verrouillé par un code se télécharge en POST (le code ne transite jamais dans l'URL).
export const GET = (req: Request, ctx: { params: Promise<{ id: string }> }) => handle(req, ctx, "");
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const body = (await req.json().catch(() => ({}))) as { code?: unknown };
  return handle(req, ctx, typeof body.code === "string" ? body.code : "");
}

async function handle(_req: Request, { params }: { params: Promise<{ id: string }> }, code: string) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Introuvable", { status: 404 });
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return new Response("Non authentifié", { status: 401 });

  const admin = createAdmin();
  const { data: tr } = await admin.from("transfers").select("*").eq("id", id).maybeSingle();
  if (!tr || (tr.recipient_id !== data.user.id && tr.sender_id !== data.user.id)) {
    return new Response("Introuvable", { status: 404 });
  }
  const key = isCodeWrapped(tr.wrapped_key) ? unwrapKeyWithCode(tr.wrapped_key, code) : unwrapKey(tr.wrapped_key);
  if (!key) return new Response("Code requis ou incorrect", { status: 403 });
  const dl = await admin.storage.from("transfers").download(tr.storage_path);
  if (dl.error || !dl.data) return new Response("Introuvable", { status: 404 });
  const enc = Buffer.from(await dl.data.arrayBuffer());

  const safe = tr.file_name.replace(/[\r\n"]/g, "_");
  return new Response(decryptStream(enc, key), {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="${safe.replace(/[^\x20-\x7e]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(tr.file_name)}`,
      "Content-Length": String(tr.file_size),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
