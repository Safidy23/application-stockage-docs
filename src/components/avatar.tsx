/* eslint-disable @next/next/no-img-element */
export function Avatar({ src, label, className = "h-9 w-9 text-xs" }: { src?: string | null; label: string; className?: string }) {
  return (
    <span className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-surface-2 font-medium uppercase ${className}`}>
      {src ? <img src={src} alt="" className="h-full w-full object-cover" /> : label.slice(0, 2)}
    </span>
  );
}
