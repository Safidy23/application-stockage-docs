import { NextResponse } from "next/server";
import { verifyCode } from "@/lib/vault";
import { bump, resolveShare } from "@/lib/share";

const MAX_ATTEMPTS = 5;
const LOCK_MINUTES = 5;

const back = (req: Request, token: string, e?: string) =>
  NextResponse.redirect(new URL(`/s/${token}${e ? `?e=${e}` : ""}`, req.url), 303);

async function deliver(req: Request, token: string, password: string | null) {
  const share = await resolveShare(token);
  if (!share) return new NextResponse("Lien invalide ou expiré", { status: 404 });
  const { admin, file, share: s } = share;
  if (s.max_downloads !== null && s.download_count >= s.max_downloads) return back(req, token);

  if (s.locked) {
    if (password === null) return back(req, token); // un lien verrouillé ne se télécharge qu'avec son mot de passe
    if (s.locked_until && new Date(s.locked_until).getTime() > Date.now()) return back(req, token, "wait");
    if (!s.hash || !s.salt || !verifyCode(password, s.salt, s.hash)) {
      const attempts = s.failed_attempts + 1;
      await admin.from("share_links").update(
        attempts >= MAX_ATTEMPTS
          ? { failed_attempts: 0, locked_until: new Date(Date.now() + LOCK_MINUTES * 60_000).toISOString() }
          : { failed_attempts: attempts },
      ).eq("id", s.id);
      return back(req, token, attempts >= MAX_ATTEMPTS ? "wait" : "bad");
    }
    if (s.failed_attempts) await admin.from("share_links").update({ failed_attempts: 0, locked_until: null }).eq("id", s.id);
  }

  if (!(await bump(admin, s, "download_count"))) return back(req, token); // limite atteinte entre-temps
  const { data, error } = await admin.storage.from("files")
    .createSignedUrl(file.storage_path, 60, { download: file.file_name });
  if (error || !data) return new NextResponse("Indisponible", { status: 500 });
  return NextResponse.redirect(data.signedUrl, 303);
}

export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  return deliver(req, (await params).token, null);
}

export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const form = await req.formData().catch(() => null);
  const pw = form?.get("password");
  return deliver(req, (await params).token, typeof pw === "string" ? pw.slice(0, 200) : "");
}
