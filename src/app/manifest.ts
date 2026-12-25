import type { MetadataRoute } from "next";

// Rend SafeBox installable (Android, iPhone, ordinateur) tout en restant une application en ligne.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SafeBox",
    short_name: "SafeBox",
    description: "Stockage de fichiers privé et sécurisé.",
    id: "/",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#0b0f0e",
    theme_color: "#0b0f0e",
    lang: "fr",
    icons: [
      { src: "/icons/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
