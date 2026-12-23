// Histogramme léger en HTML/CSS (aucune dépendance). Accessible : chaque barre a un titre.
export function BarChart({ data, format = (n) => String(n) }: {
  data: { label: string; value: number }[];
  format?: (n: number) => string;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const step = Math.max(1, Math.ceil(data.length / 6));
  return (
    <div>
      <div className="flex h-32 items-end gap-[3px]" role="img"
        aria-label={data.map((d) => `${d.label}: ${format(d.value)}`).join(", ")}>
        {data.map((d) => (
          <div key={d.label} title={`${d.label} : ${format(d.value)}`} className="group flex h-full flex-1 items-end">
            <div className="w-full rounded-t-sm bg-accent/80 group-hover:bg-accent"
              style={{ height: d.value === 0 ? "2px" : `${Math.max(4, (d.value / max) * 100)}%`, opacity: d.value === 0 ? 0.25 : 1 }} />
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[11px] text-muted">
        {data.filter((_, i) => i % step === 0).map((d) => <span key={d.label}>{d.label.slice(5)}</span>)}
      </div>
    </div>
  );
}
