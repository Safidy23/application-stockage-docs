"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, SkipBack, SkipForward, Music } from "lucide-react";
import { useApp } from "@/components/providers";
import { getFileUrl } from "@/app/(dashboard)/actions";

type Track = { id: string; name: string };

// Lecteur : l'URL signée (1 h) n'est demandée qu'au moment de lire une piste.
export function MusicPlayer({ tracks }: { tracks: Track[] }) {
  const { t, toast } = useApp();
  const audio = useRef<HTMLAudioElement>(null);
  const [index, setIndex] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);

  const load = async (i: number) => {
    const el = audio.current;
    if (!el || !tracks[i]) return;
    setIndex(i);
    try {
      el.src = await getFileUrl(tracks[i].id, false, true);
      await el.play();
    } catch { setPlaying(false); toast.error(t("actionFailed")); }
  };
  const toggle = () => {
    const el = audio.current;
    if (!el) return;
    if (index === null) return void load(0);
    if (el.paused) void el.play(); else el.pause();
  };
  const step = (d: number) => {
    if (!tracks.length) return;
    void load(((index ?? 0) + d + tracks.length) % tracks.length);
  };

  useEffect(() => {
    const el = audio.current;
    return () => { el?.pause(); };
  }, []);

  if (tracks.length === 0) return null;
  const current = index !== null ? tracks[index] : null;
  const btn = "flex h-10 w-10 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-fg active:scale-95";

  return (
    <>
      <audio ref={audio} preload="none"
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
        onEnded={() => step(1)}
        onTimeUpdate={(e) => { const a = e.currentTarget; setProgress(a.duration ? (a.currentTime / a.duration) * 100 : 0); }} />
      <ul className="mb-4 divide-y divide-line rounded-lg border border-line bg-surface">
        {tracks.map((tr, i) => (
          <li key={tr.id}>
            <button onClick={() => (i === index ? toggle() : void load(i))}
              className={`flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-2 ${i === index ? "text-accent" : ""}`}>
              {i === index && playing ? <Pause size={16} /> : <Play size={16} />}
              <span className="truncate">{tr.name}</span>
            </button>
          </li>
        ))}
      </ul>
      {current && (
        <div className="sheet-in fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 border-t border-line bg-surface/95 backdrop-blur lg:bottom-0 lg:left-60">
          <div className="h-0.5 bg-line"><div className="h-full bg-accent transition-[width]" style={{ width: `${progress}%` }} /></div>
          <div className="flex items-center gap-2 px-3 py-2 sm:px-6">
            <Music size={18} className="shrink-0 text-accent" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13.5px]">{current.name}</p>
              <p className="text-xs text-muted">{t("m_nowPlaying")}</p>
            </div>
            <button aria-label={t("m_prev")} onClick={() => step(-1)} className={btn}><SkipBack size={17} /></button>
            <button aria-label={playing ? t("m_pause") : t("m_play")} onClick={toggle}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-on-accent active:scale-95">
              {playing ? <Pause size={17} /> : <Play size={17} />}
            </button>
            <button aria-label={t("m_next")} onClick={() => step(1)} className={btn}><SkipForward size={17} /></button>
          </div>
        </div>
      )}
      {current && <div className="h-20" aria-hidden />}
    </>
  );
}
