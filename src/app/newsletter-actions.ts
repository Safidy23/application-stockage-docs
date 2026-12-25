"use server";

import { revalidatePath } from "next/cache";
import { logActivity } from "@/lib/activity";
import { requireAdmin } from "@/lib/admin";
import { mailConfigured } from "@/lib/mailer";
import { sendAnnouncement, sendConfirmation, siteOrigin, validEmail } from "@/lib/newsletter";
import { createAdmin, createClient } from "@/lib/supabase/server";

// Abonnement depuis le pied de page. Un compte connecté (e-mail déjà vérifié) est confirmé tout de suite ;
// un visiteur reçoit un e-mail de confirmation, pour que personne ne puisse inscrire l'adresse d'un autre.
export async function subscribeNewsletter(rawEmail: string) {
  const email = String(rawEmail ?? "").trim().toLowerCase();
  if (!validEmail(email)) return { ok: false as const, error: "bad" as const };
  const { data } = await (await createClient()).auth.getUser();
  const verified = Boolean(data.user && data.user.email?.toLowerCase() === email && data.user.email_confirmed_at);
  if (!verified && !mailConfigured()) return { ok: false as const, error: "unavailable" as const };

  const admin = createAdmin();
  const { data: existing, error: e0 } = await admin.from("newsletter_subscribers").select("id,token,confirmed").ilike("email", email).maybeSingle();
  if (e0) return { ok: false as const, error: "missing" as const };
  if (existing?.confirmed) return { ok: true as const, status: "already" as const };

  let token = existing?.token as string | undefined;
  if (!existing) {
    const { data: row, error } = await admin.from("newsletter_subscribers")
      .insert({ email, user_id: verified ? data.user!.id : null, confirmed: verified }).select("token").single();
    if (error || !row) return { ok: false as const, error: "failed" as const };
    token = row.token as string;
  } else if (verified) {
    await admin.from("newsletter_subscribers").update({ confirmed: true, user_id: data.user!.id }).eq("id", existing.id);
  }
  if (verified) return { ok: true as const, status: "confirmed" as const };
  const sent = await sendConfirmation(email, await siteOrigin(), token!);
  return sent ? { ok: true as const, status: "pending" as const } : { ok: false as const, error: "unavailable" as const };
}

export async function unsubscribeMe() {
  const { data } = await (await createClient()).auth.getUser();
  if (!data.user?.email) return { ok: false as const };
  await createAdmin().from("newsletter_subscribers").delete().ilike("email", data.user.email);
  return { ok: true as const };
}

// Administrateur : envoie une annonce à tous les abonnés confirmés (un e-mail par personne).
export async function adminSendNewsletter(subject: string, body: string, link: string) {
  const { admin, user } = await requireAdmin();
  const s = String(subject ?? "").trim().slice(0, 150);
  const b = String(body ?? "").trim().slice(0, 5000);
  const l = String(link ?? "").trim();
  if (!s || !b) return { ok: false as const, error: "empty" as const };
  if (l && !/^https?:\/\/\S+$/i.test(l)) return { ok: false as const, error: "link" as const };
  if (!mailConfigured()) return { ok: false as const, error: "unavailable" as const };
  const { data, error } = await admin.from("newsletter_subscribers").select("email,token").eq("confirmed", true).limit(300);
  if (error) return { ok: false as const, error: "missing" as const };
  const origin = await siteOrigin();
  const subs = (data ?? []) as { email: string; token: string }[];
  let sent = 0;
  for (let i = 0; i < subs.length; i += 10) {
    const res = await Promise.all(subs.slice(i, i + 10).map((x) => sendAnnouncement(x.email, origin, x.token, s, b, l)));
    sent += res.filter(Boolean).length;
  }
  await logActivity(admin, user, "admin.newsletter", `${s} (${sent}/${subs.length})`);
  revalidatePath("/admin/newsletter");
  return { ok: true as const, sent, total: subs.length };
}
