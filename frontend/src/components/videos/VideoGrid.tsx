import VideoCard from "./VideoCard";
import type { Video } from "../../types/video";

interface VideoGridProps {
  videos: Video[];
  loading?: boolean;
  error?: string | null;
  onPlay?: (video: Video) => void;
  onToggleWatchLater?: (video: Video) => void;
  onOpenMenu?: (video: Video) => void;
  watchLaterIds?: string[];
}

export default function VideoGrid({
  videos,
  loading,
  error,
  onPlay,
  onToggleWatchLater,
  onOpenMenu,
  watchLaterIds = []
}: VideoGridProps) {
  const watchLaterSet = new Set(watchLaterIds);

  if (loading) {
    return <p className="empty-state">Cargando videos desde la API...</p>;
  }

  if (error) {
    return <p className="empty-state">Error: {error}</p>;
  }

  if (!videos.length) {
    return <p className="empty-state">No se encontraron videos para esa busqueda.</p>;
  }

  return (
    <section className="video-grid">
      {videos.map((video) => (
        <VideoCard
          key={video.id}
          video={video}
          onPlay={onPlay}
          onToggleWatchLater={onToggleWatchLater}
          onOpenMenu={onOpenMenu}
          isWatchLater={watchLaterSet.has(video.id)}
        />
      ))}
    </section>
  );
}
