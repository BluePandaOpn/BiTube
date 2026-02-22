const platformConfig = {
  brand: "BiTube",
  version: "1.1.0",
  visualMode: "glass",
  sections: [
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
  ],
  categories: ["Todo", "Musica", "React", "Programacion", "Noticias", "En vivo", "Gaming"],
  featureFlags: {
    mobileBottomNav: true,
    floatingPanels: true,
    glassMorphism: true,
    liveSection: true,
    recommendationsBySection: true,
    videoComments: true,
    watchModeDenseLayout: true
  }
};

export function getPlatformConfig(_req, res) {
  return res.status(200).json(platformConfig);
}
