// Crée (ou met à jour) un compte administrateur. Usage :
//   ADMIN_EMAIL=... ADMIN_PASSWORD=... node scripts/create-admin.mjs
// Les identifiants ne sont jamais écrits dans le code.
import { createClient } from "@supabase/supabase-js";
import fs from "node:fs";

const env = Object.fromEntries(
  fs.readFileSync(".env.local", "utf8").split(/\r?\n/)
    .filter((l) => l.includes("=") && !l.startsWith("#"))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
);
const { ADMIN_EMAIL: email, ADMIN_PASSWORD: password } = process.env;
if (!email || !password) { console.error("ADMIN_EMAIL et ADMIN_PASSWORD requis"); process.exit(1); }

const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const { data: list } = await admin.auth.admin.listUsers({ perPage: 1000 });
const existing = list?.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
const attrs = { password, email_confirm: true, app_metadata: { role: "admin" } };
const res = existing
  ? await admin.auth.admin.updateUserById(existing.id, attrs)
  : await admin.auth.admin.createUser({ email, ...attrs });
if (res.error) { console.error("Échec :", res.error.message); process.exit(1); }
console.log(existing ? "Compte existant promu administrateur." : "Compte administrateur créé.");
