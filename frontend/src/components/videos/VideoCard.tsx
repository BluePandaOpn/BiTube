import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Bookmark, BookmarkCheck, MoreVertical } from "lucide-react";
import type { Video } from "../../types/video";
import { resolvePlaybackProfile } from "../../lib/playbackProfile";

interface VideoCardProps {
  video: Video;
  onPlay?: (video: Video) => void;
  onToggleWatchLater?: (video: Video) => void;
  onOpenMenu?: (video: Video) => void;
  isWatchLater?: boolean;
}

export default function VideoCard({
  video,
  onPlay,
  onToggleWatchLater,
  onOpenMenu,
  isWatchLater = false
}: VideoCardProps) {
  const previewRef = useRef<HTMLVideoElement | null>(null);
  const previewDelayRef = useRef<number | null>(null);
  const [isHovering, setIsHovering] = useState(false);
  const [isPreviewVisible, setIsPreviewVisible] = useState(false);
  const [{ canHover, isConstrained }] = useState(() => resolvePlaybackProfile());
  const [previewEnabled, setPreviewEnabled] = useState(() => canHover && !isConstrained);
  const isLiveVideo =
    video.section === "En directo" || video.uploadedAt.toLowerCase().includes("directo");

  function handleToggleWatchLater(event: MouseEvent<HTMLButtonElement>) {
    event.stopPropagation();
    onToggleWatchLater?.(video);
  }

  function handleOpenMenu(event: MouseEvent<HTMLButtonElement>) {
    event.stopPropagation();
    onOpenMenu?.(video);
  }

  function handleMouseEnter() {
    if (!previewEnabled) return;
    if (previewDelayRef.current) {
      window.clearTimeout(previewDelayRef.current);
    }
    previewDelayRef.current = window.setTimeout(() => setIsHovering(true), 180);
  }

  function handleMouseLeave() {
    if (previewDelayRef.current) {
      window.clearTimeout(previewDelayRef.current);
      previewDelayRef.current = null;
    }
    setIsHovering(false);
    setIsPreviewVisible(false);
    const preview = previewRef.current;
    if (!preview) return;
    preview.pause();
    preview.currentTime = 0;
  }

  useEffect(() => {
    const preview = previewRef.current;
    if (!preview || !previewEnabled) return;

    if (!isHovering) return;

    const playback = preview.play();
    if (playback && typeof playback.catch === "function") {
      playback.catch(() => {
        setPreviewEnabled(false);
        setIsHovering(false);
        setIsPreviewVisible(false);
      });
    }
  }, [isHovering, previewEnabled, video.videoUrl]);

  useEffect(
    () => () => {
      if (previewDelayRef.current) {
        window.clearTimeout(previewDelayRef.current);
      }
    },
    []
  );

  return (
    <article
      className={`video-card ${isLiveVideo ? "video-card-live" : ""}`}
      onClick={() => onPlay?.(video)}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <div className={`thumbnail-wrapper ${isPreviewVisible ? "previewing" : ""}`}>
        <img className="thumbnail" src={video.thumbnail} alt={video.title} />
        {previewEnabled ? (
          <video
            ref={previewRef}
            className={`thumbnail-preview ${isPreviewVisible ? "is-visible" : ""}`}
            src={video.videoUrl}
            muted
            loop
            playsInline
            preload="none"
            aria-hidden="true"
            onLoadedData={() => {
              if (isHovering) setIsPreviewVisible(true);
            }}
            onError={() => {
              setPreviewEnabled(false);
              setIsPreviewVisible(false);
            }}
          />
        ) : null}
        <span className="duration">{video.duration}</span>
        <span className="section-pill">{isLiveVideo ? "En directo" : video.section}</span>
        {isLiveVideo ? (
          <span className="live-dot-pill">
            <span className="live-dot" />
            LIVE
          </span>
        ) : null}
        <button
          className={`watch-later-badge ${isWatchLater ? "active" : ""}`}
          type="button"
          onClick={handleToggleWatchLater}
          title={isWatchLater ? "Quitar de Ver mas tarde" : "Guardar en Ver mas tarde"}
        >
          {isWatchLater ? <BookmarkCheck size={15} /> : <Bookmark size={15} />}
        </button>
      </div>
      <div className="video-content youtube-meta">
        <div className="channel-avatar" aria-hidden="true">
          {video.channel.charAt(0)}
        </div>
        <div className="meta-text">
          <h3>{video.title}</h3>
          <p>{video.channel}</p>
          <p>
            {video.views} | {video.uploadedAt}
          </p>
        </div>
        <button
          type="button"
          className="video-more-btn"
          title="Mas acciones"
          onClick={handleOpenMenu}
        >
          <MoreVertical size={16} />
        </button>
      </div>
    </article>
  );
}
