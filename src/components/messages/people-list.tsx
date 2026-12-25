"use client";

import { useState } from "react";
import Link from "next/link";
import { useApp } from "@/components/providers";
import { Avatar } from "@/components/avatar";
import type { Person } from "@/lib/people";

// Toutes les personnes inscrites, visibles directement ; cliquer ouvre la discussion.
export function PeopleList({ people, current, basePath = "/messages" }: { people: Person[]; current?: string; basePath?: string }) {
  const { t } = useApp();
  const [q, setQ] = useState("");
  const k = q.trim().toLowerCase();
  const shown = people.filter((p) => !k || (p.label + " " + p.email).toLowerCase().includes(k));
  return (
    <div className="border-t border-line">
      <p className="px-4 pb-1 pt-3 text-xs font-medium uppercase tracking-wide text-muted">{t("fr_directory")} ({people.length})</p>
      <div className="px-3 pb-2">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("fr_filter")} aria-label={t("fr_filter")}
          className="h-9 w-full rounded-md border border-line bg-bg px-3 text-[13px] focus:border-accent focus:outline-none" />
      </div>
      <ul className="max-h-[50vh] divide-y divide-line overflow-y-auto border-t border-line">
        {shown.length === 0 && <li className="px-4 py-6 text-center text-muted">{t("fr_noPeople")}</li>}
        {shown.map((p) => (
          <li key={p.id}>
            <Link href={`${basePath}?with=${p.id}`}
              className={`flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-surface-2 ${p.id === current ? "bg-surface-2" : ""}`}>
              <Avatar src={p.avatar} label={p.label} className="h-9 w-9 text-xs" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{p.label}</span>
                <span className="block truncate text-[13px] text-muted">{p.email}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
