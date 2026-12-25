import { headers } from "next/headers";
import { esc, layout, sendMail } from "@/lib/mailer";

export const validEmail = (e: string) => e.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

export async function siteOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  return `${proto}://${host}`;
}

export function sendConfirmation(to: string, origin: string, token: string) {
  const url = `${origin}/newsletter/confirm?token=${token}`;
  return sendMail(to, "Confirmez votre inscription à la newsletter SafeBox",
    layout("Confirmez votre inscription",
      `<p>Vous avez demandé à recevoir les nouveautés de SafeBox. Cliquez pour confirmer :</p>
       <p><a href="${url}" style="display:inline-block;background:#0f8f66;color:#fff;text-decoration:none;padding:10px 18px;border-radius:6px;font-weight:bold">Confirmer mon inscription</a></p>`,
      "Si vous n'êtes pas à l'origine de cette demande, ignorez simplement ce message : aucune inscription ne sera enregistrée."),
    `Confirmez votre inscription à la newsletter SafeBox : ${url}`);
}

export function sendAnnouncement(to: string, origin: string, token: string, subject: string, body: string, link: string) {
  const unsub = `${origin}/newsletter/unsubscribe?token=${token}`;
  const paras = body.split(/\n{2,}/).map((p) => `<p style="margin:0 0 12px">${esc(p).replace(/\n/g, "<br>")}</p>`).join("");
  const cta = link ? `<p><a href="${esc(link)}" style="display:inline-block;background:#0f8f66;color:#fff;text-decoration:none;padding:10px 18px;border-radius:6px;font-weight:bold">Découvrir</a></p>` : "";
  return sendMail(to, subject,
    layout(subject, paras + cta, `Vous recevez ce message car vous êtes abonné(e) à la newsletter SafeBox. <a href="${unsub}" style="color:#6b7771">Se désabonner</a>`),
    `${subject}\n\n${body}\n${link ? `\n${link}\n` : ""}\nSe désabonner : ${unsub}`);
}
