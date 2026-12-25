"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { useApp } from "@/components/providers";
import type { Person } from "@/lib/people";
import { createGroup } from "@/app/(dashboard)/social-actions";

export function GroupCreate({ friends }: { friends: Person[] }) {
  const { t, toast } = useApp();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [pending, start] = useTransition();

  return (
    <div className="p-3">
      {!open ? (
        <button onClick={() => setOpen(true)}
          className="flex h-10 w-full items-center justify-center gap-2 rounded-md bg-accent font-medium text-on-accent transition-transform hover:bg-accent-soft active:scale-[0.98]"><Plus size={16} />{t("gr_new")}</button>
      ) : (
        <form className="fade-in space-y-3" onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await createGroup(name, [...picked]).catch(() => null);
            if (r?.ok) { toast.success(t("gr_created")); setOpen(false); setName(""); setPicked(new Set()); router.push(`/groups?g=${r.id}`); }
            else toast.error(t("actionFailed"));
          });
        }}>
          <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={60} placeholder={t("gr_name")}
            className="h-10 w-full rounded-md border border-line bg-bg px-3 focus:border-accent focus:outline-none" />
          <p className="text-[13px] text-muted">{t("gr_pickFriends")}</p>
          {friends.length === 0 ? <p className="text-[13px] text-muted">{t("gr_noFriends")}</p> : (
            <ul className="max-h-48 divide-y divide-line overflow-y-auto rounded-md border border-line">
              {friends.map((f) => (
                <li key={f.id}>
                  <label className="flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-surface-2">
                    <input type="checkbox" checked={picked.has(f.id)} className="h-4 w-4 accent-[var(--accent)]"
                      onChange={(e) => setPicked((s) => { const n = new Set(s); if (e.target.checked) n.add(f.id); else n.delete(f.id); return n; })} />
                    <Avatar src={f.avatar} label={f.label} className="h-7 w-7 text-[10px]" />
                    <span className="min-w-0"><span className="block truncate">{f.label}</span><span className="block truncate text-xs text-muted">{f.email}</span></span>
                  </label>
                </li>
              ))}
            </ul>
          )}
          <div className="flex gap-2">
            <button type="button" onClick={() => setOpen(false)} className="h-10 flex-1 rounded-md border border-line hover:bg-surface-2">{t("cancel")}</button>
            <button disabled={pending || !name.trim()} className="h-10 flex-1 rounded-md bg-accent font-medium text-on-accent hover:bg-accent-soft disabled:opacity-60">{t("gr_create")}</button>
          </div>
        </form>
      )}
    </div>
  );
}
