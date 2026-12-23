import { NextResponse } from "next/server";
import { resolveShare } from "@/lib/share";

export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const share = await resolveShare(token);
  if (!share) return new NextResponse("Lien invalide ou expiré", { status: 404 });
  const { data, error } = await share.admin.storage
    .from("files")
    .createSignedUrl(share.file.storage_path, 60, { download: share.file.file_name });
  if (error || !data) return new NextResponse("Indisponible", { status: 500 });
  return NextResponse.redirect(data.signedUrl);
}
