export function PageHeader({ title, description }: { title: string; description?: string }) {
  return (
    <div className="mb-6">
      <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
      {description && <p className="mt-1 text-muted">{description}</p>}
    </div>
  );
}

export function DemoNotice() {
  return (
    <p className="mb-5 rounded-md border border-line bg-surface px-3 py-2 text-xs text-muted">
      Données de démonstration. Le stockage réel sera activé avec Supabase.
    </p>
  );
}
