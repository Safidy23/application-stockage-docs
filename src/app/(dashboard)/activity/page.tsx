import { DemoNotice, PageHeader } from "@/components/layout/page-header";

export const metadata = { title: "Activité · SafeBox" };

const events = [
  ["Ajout", "Contrat de location.pdf", "18 déc. 2026, 14:02"],
  ["Téléchargement", "Budget 2027.xlsx", "17 déc. 2026, 09:41"],
  ["Connexion", "Navigateur sur Windows", "17 déc. 2026, 09:38"],
  ["Suppression", "Ancien devis.pdf", "14 oct. 2026, 18:20"],
];

export default function ActivityPage() {
  return (
    <>
      <PageHeader title="Activité" description="Les actions importantes sur votre compte." />
      <DemoNotice />
      <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
        {events.map(([a, t, d]) => (
          <li key={d} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
            <span><span className="font-medium">{a}</span> <span className="text-muted">· {t}</span></span>
            <span className="text-xs text-muted">{d}</span>
          </li>
        ))}
      </ul>
    </>
  );
}
