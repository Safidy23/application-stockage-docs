export default function Loading() {
  return (
    <div aria-busy="true" className="space-y-4">
      <div className="skeleton h-7 w-48" />
      <div className="skeleton h-4 w-72 max-w-full" />
      <div className="grid gap-4 pt-4 sm:grid-cols-3">
        <div className="skeleton h-24" /><div className="skeleton h-24 sm:col-span-2" />
      </div>
      <div className="skeleton h-64" />
    </div>
  );
}
