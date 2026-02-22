/**
 * Constantes de UI para mantener una sola fuente de verdad en Home/Watch.
 */
export const fallbackCategories = [
  "Todo",
  "Musica",
  "React",
  "Programacion",
  "Noticias",
  "En vivo",
  "Gaming",
  "Podcasts",
  "Backend",
  "Frontend"
];

export const fallbackSections = [
  "Inicio",
  "Shorts",
  "Suscripciones",
  "Tu",
  "Tu canal",
  "Biblioteca",
  "Historial",
  "Explorar",
  "En directo",
  "Me gusta"
];

export function toSectionThemeClass(section: string) {
  return `section-theme-${section.toLowerCase().replace(/\s+/g, "-")}`;
}

