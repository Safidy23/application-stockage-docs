import { ImageResponse } from "next/og";

const SIZES: Record<string, { px: number; pad: number }> = {
  "192": { px: 192, pad: 0 },
  "512": { px: 512, pad: 0 },
  maskable: { px: 512, pad: 0.18 }, // marge de sécurité : Android recadre les icônes « maskable »
  apple: { px: 180, pad: 0 },
};

// Icône de l'application : bouclier SafeBox blanc sur fond vert.
export async function GET(_req: Request, { params }: { params: Promise<{ name: string }> }) {
  const cfg = SIZES[(await params).name];
  if (!cfg) return new Response("Introuvable", { status: 404 });
  const glyph = Math.round(cfg.px * (0.56 - cfg.pad));
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#0f9f6e" }}>
        <svg width={glyph} height={glyph} viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      </div>
    ),
    { width: cfg.px, height: cfg.px, headers: { "Cache-Control": "public, max-age=86400" } },
  );
}
