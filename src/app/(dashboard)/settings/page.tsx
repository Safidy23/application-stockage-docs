import { DemoNotice, PageHeader } from "@/components/layout/page-header";

export const metadata = { title: "Paramètres · SafeBox" };

function Field({ label, type = "text", ph }: { label: string; type?: string; ph?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] text-muted">{label}</span>
      <input type={type} placeholder={ph} className="h-10 w-full rounded-md border border-line bg-bg px-3 focus:border-accent focus:outline-none" />
    </label>
  );
}

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Paramètres" description="Profil et sécurité du compte." />
      <DemoNotice />
      <div className="max-w-xl space-y-6">
        <section className="space-y-4 rounded-lg border border-line bg-surface p-5">
          <h2 className="font-medium">Profil</h2>
          <Field label="Nom affiché" ph="Votre nom" />
          <Field label="Adresse e-mail" type="email" ph="vous@exemple.com" />
          <button className="h-9 rounded-md bg-accent px-4 font-medium text-on-accent hover:bg-accent-soft">Enregistrer</button>
        </section>
        <section className="space-y-4 rounded-lg border border-line bg-surface p-5">
          <h2 className="font-medium">Mot de passe</h2>
          <Field label="Nouveau mot de passe" type="password" />
          <button className="h-9 rounded-md border border-line px-4 hover:bg-surface-2">Mettre à jour</button>
        </section>
      </div>
    </>
  );
}
