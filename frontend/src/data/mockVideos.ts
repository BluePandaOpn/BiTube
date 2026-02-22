import type { Video } from "../types/video";

export const mockVideos: Video[] = [
  {
    id: "1",
    title: "Construyendo BiTube desde cero con React + Node",
    channel: "BiTube Dev",
    views: "34 k visualizaciones",
    uploadedAt: "Hace 2 dias",
    duration: "12:40",
    videoUrl:
      "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
    section: "Inicio",
    category: "Programacion",
    thumbnail:
      "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=900&q=80"
  },
  {
    id: "2",
    title: "Arquitectura limpia para proyectos JavaScript",
    channel: "Codigo Modular",
    views: "12 k visualizaciones",
    uploadedAt: "Hace 4 dias",
    duration: "18:05",
    videoUrl:
      "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4",
    section: "Explorar",
    category: "Backend",
    thumbnail:
      "https://images.unsplash.com/photo-1516321497487-e288fb19713f?auto=format&fit=crop&w=900&q=80"
  },
  {
    id: "3",
    title: "TypeScript practico para apps escalables",
    channel: "Frontend Pro",
    views: "56 k visualizaciones",
    uploadedAt: "Hace 1 semana",
    duration: "24:10",
    videoUrl:
      "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4",
    section: "Suscripciones",
    category: "React",
    thumbnail:
      "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=900&q=80"
  },
  {
    id: "4",
    title: "Express API: estructura profesional paso a paso",
    channel: "Backend Lab",
    views: "21 k visualizaciones",
    uploadedAt: "Hace 3 semanas",
    duration: "15:33",
    videoUrl:
      "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4",
    section: "En directo",
    category: "En vivo",
    thumbnail:
      "https://images.unsplash.com/photo-1484417894907-623942c8ee29?auto=format&fit=crop&w=900&q=80"
  }
];
