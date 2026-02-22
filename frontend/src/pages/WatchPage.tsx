import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  Bell,
  BellRing,
  Bookmark,
  BookmarkCheck,
  MessageSquare,
  MoreVertical,
  Monitor,
  Moon,
  Settings,
  Share2,
  Sun,
  ThumbsDown,
  ThumbsUp,
  UserCheck,
  UserPlus
} from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import Navbar from "../components/layout/Navbar";
import MobileMenuDrawer from "../components/layout/MobileMenuDrawer";
import {
  fetchVideoById,
  fetchVideoComments,
  trackUserEvent,
  fetchVideos,
  likeVideoComment,
  postVideoComment,
  registerVideoView
} from "../lib/platform";
import { mockVideos } from "../data/mockVideos";
import {
  cycleSubscriptionNotify,
  markInboxAsRead,
  pushInboxMessage,
  pushChannelMessage,
  recordVideoHistory,
  toggleSubscription,
  toggleVideoDislike,
  toggleVideoLike,
  toggleWatchLater
} from "../lib/userStore";
import { useUserProfile } from "../hooks/useUserProfile";
import type { Video } from "../types/video";
import type { VideoComment } from "../types/comment";
import { resolvePlaybackProfile } from "../lib/playbackProfile";

function notifyLabel(value: "none" | "personalized" | "all") {
  if (value === "all") return "Campana: Todas";
  if (value === "personalized") return "Campana: Personalizado";
  return "Campana: Desactivada";
}

function formatCommentDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Fecha desconocida";
  return date.toLocaleString("es-ES", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function WatchRecommendedCard({
  item,
  isActive,
  onNavigate,
  onOpenMenu,
  allowPreview
}: {
  item: Video;
  isActive: boolean;
  onNavigate: (videoId: string) => void;
  onOpenMenu: (video: Video) => void;
  allowPreview: boolean;
}) {
  const previewRef = useRef<HTMLVideoElement | null>(null);
  const previewDelayRef = useRef<number | null>(null);
  const [isHovering, setIsHovering] = useState(false);
  const [isPreviewVisible, setIsPreviewVisible] = useState(false);
  const [previewEnabled, setPreviewEnabled] = useState(allowPreview);

  useEffect(() => {
    setPreviewEnabled(allowPreview);
  }, [allowPreview]);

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
  }, [isHovering, previewEnabled, item.videoUrl]);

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
      className={`watch-rec-card ${isActive ? "active" : ""}`}
      role="button"
      tabIndex={0}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onClick={() => onNavigate(item.id)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onNavigate(item.id);
        }
      }}
    >
      <div className={`watch-rec-media ${isPreviewVisible ? "previewing" : ""}`}>
        <img src={item.thumbnail} alt={item.title} />
        {previewEnabled ? (
          <video
            ref={previewRef}
            className={`watch-rec-preview ${isPreviewVisible ? "is-visible" : ""}`}
            src={item.videoUrl}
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
      </div>
      <div>
        <h3>{item.title}</h3>
        <p>{item.channel}</p>
        <p>
          {item.views} | {item.uploadedAt}
        </p>
      </div>
      <button
        type="button"
        className="watch-rec-more"
        onClick={(event) => {
          event.stopPropagation();
          onOpenMenu(item);
        }}
      >
        <MoreVertical size={16} />
      </button>
    </article>
  );
}

export default function WatchPage() {
  const PLAYER_SETTINGS_KEY = "bitube-player-settings-v1";
  const { videoId } = useParams();
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState("");
  const [video, setVideo] = useState<Video | null>(null);
  const [recommended, setRecommended] = useState<Video[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [comments, setComments] = useState<VideoComment[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(true);
  const [commentsError, setCommentsError] = useState<string | null>(null);
  const [commentSort, setCommentSort] = useState<"recent" | "top">("recent");
  const [commentAuthor, setCommentAuthor] = useState("Usuario BiTube");
  const [commentText, setCommentText] = useState("");
  const [publishingComment, setPublishingComment] = useState(false);

  const { userProfile, updateProfile } = useUserProfile();
  const [showSubscriptionsPanel, setShowSubscriptionsPanel] = useState(false);
  const [showMessagePanel, setShowMessagePanel] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [recMenuVideo, setRecMenuVideo] = useState<Video | null>(null);
  const [messageDraft, setMessageDraft] = useState("");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [uiFx, setUiFx] = useState<"" | "like" | "dislike" | "subscribe" | "bell">("");
  const [autoPlayNext, setAutoPlayNext] = useState(true);
  const [nextCountdown, setNextCountdown] = useState<number | null>(null);
  const [showPlayerTools, setShowPlayerTools] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [qualityPreset, setQualityPreset] = useState<"Auto" | "1080p" | "720p" | "480p">("Auto");
  const [captionsEnabled, setCaptionsEnabled] = useState(false);
  const [ambientMode, setAmbientMode] = useState(true);
  const [theaterMode, setTheaterMode] = useState(false);
  const [themePreference, setThemePreference] = useState<"auto" | "light" | "dark">("auto");
  const [resolvedTheme, setResolvedTheme] = useState<"light" | "dark">("light");
  const progressBucketRef = useRef(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [playbackProfile] = useState(() => resolvePlaybackProfile());
  const deviceContext = /Mobi|Android/i.test(navigator.userAgent) ? "mobile" : "desktop";
  const effectiveQuality = qualityPreset === "Auto" ? playbackProfile.autoQuality : qualityPreset;
  const allowPreview = playbackProfile.canHover && !playbackProfile.isConstrained;

  function logEvent(
    eventType:
      | "impression"
      | "play_start"
      | "watch_progress"
      | "watch_complete"
      | "like"
      | "dislike"
      | "save_watch_later"
      | "share"
      | "search_query"
      | "skip"
      | "not_interested",
    payload?: { videoId?: string; value?: number; query?: string; source?: string }
  ) {
    void trackUserEvent({
      userId: userProfile.id,
      videoId: payload?.videoId || videoId,
      eventType,
      value: payload?.value,
      context: {
        section: video?.section || "",
        category: video?.category || "",
        source: payload?.source || "watch",
        query: payload?.query || searchTerm.trim(),
        device: deviceContext
      }
    }).catch(() => {
      // Telemetria no bloqueante.
    });
  }
  const unreadCount = useMemo(
    () => userProfile.inbox.filter((message) => !message.read).length,
    [userProfile.inbox]
  );

  useEffect(() => {
    if (!statusMessage) return;
    const timer = setTimeout(() => setStatusMessage(null), 2200);
    return () => clearTimeout(timer);
  }, [statusMessage]);

  useEffect(() => {
    function handleResize() {
      if (window.innerWidth > 900) {
        setMobileMenuOpen(false);
      }
    }

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(PLAYER_SETTINGS_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<{
        playbackRate: number;
        qualityPreset: "Auto" | "1080p" | "720p" | "480p";
        captionsEnabled: boolean;
        ambientMode: boolean;
        theaterMode: boolean;
        themePreference: "auto" | "light" | "dark";
      }>;
      if (typeof parsed.playbackRate === "number") setPlaybackRate(parsed.playbackRate);
      if (parsed.qualityPreset) setQualityPreset(parsed.qualityPreset);
      if (typeof parsed.captionsEnabled === "boolean") setCaptionsEnabled(parsed.captionsEnabled);
      if (typeof parsed.ambientMode === "boolean") setAmbientMode(parsed.ambientMode);
      if (typeof parsed.theaterMode === "boolean") setTheaterMode(parsed.theaterMode);
      if (parsed.themePreference) setThemePreference(parsed.themePreference);
    } catch (_error) {
      // No bloquea experiencia si hay datos corruptos.
    }
  }, []);

  useEffect(() => {
    if (!playbackProfile.isConstrained) return;
    setAutoPlayNext(false);
    setAmbientMode(false);
  }, [playbackProfile.isConstrained]);

  useEffect(() => {
    const payload = {
      playbackRate,
      qualityPreset,
      captionsEnabled,
      ambientMode,
      theaterMode,
      themePreference
    };
    localStorage.setItem(PLAYER_SETTINGS_KEY, JSON.stringify(payload));
  }, [playbackRate, qualityPreset, captionsEnabled, ambientMode, theaterMode, themePreference]);

  useEffect(() => {
    const element = videoRef.current;
    if (!element) return;
    element.playbackRate = playbackRate;
  }, [playbackRate, video?.id]);

  useEffect(() => {
    const element = videoRef.current;
    if (!element) return;

    // En equipos limitados prioriza estabilidad del decode sobre efectos de UI.
    if (playbackProfile.isConstrained) {
      element.preload = "metadata";
    } else {
      element.preload = "auto";
    }
  }, [video?.id, playbackProfile.isConstrained]);

  useEffect(() => {
    const element = videoRef.current;
    if (!element || !element.textTracks) return;
    for (let index = 0; index < element.textTracks.length; index += 1) {
      element.textTracks[index].mode = captionsEnabled ? "showing" : "hidden";
    }
  }, [captionsEnabled, video?.id]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const applyTheme = () => {
      const nextTheme = themePreference === "auto" ? (media.matches ? "dark" : "light") : themePreference;
      setResolvedTheme(nextTheme);
      document.documentElement.dataset.theme = nextTheme;
    };

    applyTheme();

    const onChange = () => {
      if (themePreference === "auto") applyTheme();
    };

    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [themePreference]);

  useEffect(() => {
    const element = videoRef.current;
    if (!element) return;

    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        element.pause();
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [video?.id]);

  useEffect(() => {
    if (nextCountdown === null) return;
    if (nextCountdown <= 0) return;

    const timer = setTimeout(() => setNextCountdown((prev) => (prev === null ? null : prev - 1)), 1000);
    return () => clearTimeout(timer);
  }, [nextCountdown]);

  useEffect(() => {
    let mounted = true;

    async function loadWatchData() {
      if (!videoId) {
        setError("Video no encontrado.");
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);

      try {
        const [videoData, videoList] = await Promise.all([
          fetchVideoById(videoId),
          fetchVideos({ section: "Todo", category: "Todo" })
        ]);

        if (!mounted) return;
        setVideo(videoData);
        setRecommended(videoList.videos.filter((item) => item.id !== videoId).slice(0, 20));
        logEvent("play_start", { videoId: videoData.id, source: "watch-load" });
        updateProfile((prev) => recordVideoHistory(prev, videoData));
      } catch (_error) {
        if (!mounted) return;

        const localVideo = mockVideos.find((item) => item.id === videoId) || null;
        if (!localVideo) {
          setError("No fue posible cargar el video.");
          setVideo(null);
          setRecommended([]);
        } else {
          setError("Sin conexion con API. Mostrando modo local.");
          setVideo(localVideo);
          setRecommended(mockVideos.filter((item) => item.id !== localVideo.id).slice(0, 20));
          updateProfile((prev) => recordVideoHistory(prev, localVideo));
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }

    void loadWatchData();

    return () => {
      mounted = false;
    };
  }, [videoId]);

  useEffect(() => {
    if (!videoId) return;
    void registerVideoView(videoId).catch(() => {
      // No bloquea reproduccion.
    });
  }, [videoId]);

  useEffect(() => {
    let mounted = true;

    async function loadComments() {
      if (!videoId) return;
      setCommentsLoading(true);
      setCommentsError(null);

      try {
        const response = await fetchVideoComments(videoId, commentSort);
        if (!mounted) return;
        setComments(response.comments);
      } catch (_error) {
        if (!mounted) return;
        setComments([]);
        setCommentsError("No fue posible cargar los comentarios.");
      } finally {
        if (mounted) setCommentsLoading(false);
      }
    }

    void loadComments();

    return () => {
      mounted = false;
    };
  }, [videoId, commentSort]);

  const filteredRecommended = useMemo(() => {
    const query = searchTerm.toLowerCase().trim();
    if (!query) return recommended;

    return recommended.filter((item) => {
      return (
        item.title.toLowerCase().includes(query) ||
        item.channel.toLowerCase().includes(query) ||
        item.section.toLowerCase().includes(query)
      );
    });
  }, [recommended, searchTerm]);

  useEffect(() => {
    if (nextCountdown !== 0) return;
    if (!autoPlayNext) return;
    const next = filteredRecommended[0];
    if (!next) return;
    navigate(`/watch/${next.id}`);
    setNextCountdown(null);
  }, [nextCountdown, autoPlayNext, filteredRecommended, navigate]);

  useEffect(() => {
    filteredRecommended.slice(0, 10).forEach((item, index) => {
      logEvent("impression", { videoId: item.id, value: 1 + (10 - index) * 0.02, source: "watch-side" });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredRecommended]);

  const liked = Boolean(video && userProfile.likedVideoIds.includes(video.id));
  const disliked = Boolean(video && userProfile.dislikedVideoIds.includes(video.id));
  const inWatchLater = Boolean(video && userProfile.watchLaterVideoIds.includes(video.id));
  const isLiveVideo = Boolean(
    video && (video.section === "En directo" || video.uploadedAt.toLowerCase().includes("directo"))
  );
  const currentSubscription =
    video && userProfile.subscriptions[video.channel]
      ? userProfile.subscriptions[video.channel]
      : { channel: video?.channel || "", subscribed: false, notify: "none" as const };

  const subscribedChannels = useMemo(() => {
    return Object.values(userProfile.subscriptions).filter((item) => item.subscribed);
  }, [userProfile.subscriptions]);

  const currentChannelMessages = useMemo(() => {
    if (!video) return [];
    return (
      userProfile.channelMessages[video.channel] || [
        "Bienvenido al canal. Gracias por apoyar este contenido."
      ]
    );
  }, [userProfile.channelMessages, video]);

  async function handleSubmitComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!videoId) return;

    const content = commentText.trim();
    if (content.length < 2) {
      setCommentsError("Escribe al menos 2 caracteres para publicar.");
      return;
    }

    setPublishingComment(true);
    setCommentsError(null);

    try {
      const response = await postVideoComment(videoId, {
        author: commentAuthor.trim() || userProfile.name,
        content
      });

      setCommentText("");
      setComments((prev) => {
        const next = [response.comment, ...prev];
        return commentSort === "top" ? [...next].sort((a, b) => b.likes - a.likes) : next;
      });
      logEvent("watch_progress", { value: 25, source: "watch-comment" });
      updateProfile((profile) =>
        pushInboxMessage(profile, {
          type: "social",
          title: "Comentario publicado",
          content: `Tu comentario se envio en este video.`
        })
      );
    } catch (_error) {
      setCommentsError("No se pudo publicar el comentario.");
    } finally {
      setPublishingComment(false);
    }
  }

  async function handleLikeComment(commentId: string) {
    if (!videoId) return;

    setComments((prev) =>
      prev.map((item) => (item.id === commentId ? { ...item, likes: item.likes + 1 } : item))
    );

    try {
      const response = await likeVideoComment(videoId, commentId);
      setComments((prev) =>
        prev.map((item) =>
          item.id === commentId ? { ...item, likes: response.comment.likes } : item
        )
      );
    } catch (_error) {
      setCommentsError("No se pudo registrar el like.");
    }
  }

  function triggerFx(type: "like" | "dislike" | "subscribe" | "bell") {
    setUiFx(type);
    setTimeout(() => setUiFx(""), 520);
  }

  function handleVideoTimeUpdate() {
    const element = videoRef.current;
    if (!element) return;
    if (!Number.isFinite(element.duration) || element.duration <= 0) return;

    const percent = Math.floor((element.currentTime / element.duration) * 100);
    const bucket = Math.floor(percent / 20) * 20;
    if (bucket <= 0 || bucket > 100) return;
    if (bucket <= progressBucketRef.current) return;

    progressBucketRef.current = bucket;
    logEvent("watch_progress", { videoId: video?.id, value: bucket, source: "watch-progress" });
  }

  function handleVideoEnded() {
    if (video?.id) {
      logEvent("watch_complete", { videoId: video.id, value: 100, source: "watch-ended" });
    }

    if (!autoPlayNext || playbackProfile.isConstrained) return;
    if (!filteredRecommended.length) return;
    setNextCountdown(5);
  }

  function handleToggleLike() {
    if (!video) return;
    triggerFx("like");
    logEvent("like", { videoId: video.id });
    updateProfile((profile) =>
      pushInboxMessage(toggleVideoLike(profile, video.id), {
        type: "activity",
        title: "Reaccion actualizada",
        content: `Marcaste Me gusta en ${video.title}.`
      })
    );
  }

  function handleToggleDislike() {
    if (!video) return;
    triggerFx("dislike");
    logEvent("dislike", { videoId: video.id });
    updateProfile((profile) =>
      pushInboxMessage(toggleVideoDislike(profile, video.id), {
        type: "activity",
        title: "Reaccion actualizada",
        content: `Marcaste No me gusta en ${video.title}.`
      })
    );
  }

  function handleToggleWatchLater() {
    if (!video) return;
    logEvent("save_watch_later", { videoId: video.id });
    updateProfile((profile) => {
      const next = toggleWatchLater(profile, video.id);
      const added = next.watchLaterVideoIds.includes(video.id);
      return pushInboxMessage(next, {
        type: "activity",
        title: added ? "Guardado en Ver mas tarde" : "Quitar de Ver mas tarde",
        content: video.title
      });
    });
  }

  function handleToggleSubscribe(channel: string) {
    triggerFx("subscribe");
    updateProfile((profile) => {
      const next = toggleSubscription(profile, channel);
      const subscribed = next.subscriptions[channel]?.subscribed;
      return pushInboxMessage(next, {
        type: "social",
        title: subscribed ? "Suscripcion activada" : "Suscripcion desactivada",
        content: channel
      });
    });
  }

  function handleCycleNotification(channel: string) {
    triggerFx("bell");
    updateProfile((profile) =>
      pushInboxMessage(cycleSubscriptionNotify(profile, channel), {
        type: "system",
        title: "Campana actualizada",
        content: `Canal: ${channel}`
      })
    );
  }

  function handleSendMessage() {
    if (!video) return;
    const text = messageDraft.trim();
    if (!text) return;
    updateProfile((profile) =>
      pushInboxMessage(pushChannelMessage(profile, video.channel, text), {
        type: "social",
        title: "Mensaje enviado",
        content: `Canal ${video.channel}: ${text.slice(0, 60)}`
      })
    );
    setMessageDraft("");
  }

  async function handleShare() {
    const shareUrl = window.location.href;
    try {
      await navigator.clipboard.writeText(shareUrl);
      logEvent("share", { videoId: video?.id, source: "watch-share" });
      setStatusMessage("Enlace copiado al portapapeles.");
      updateProfile((profile) =>
        pushInboxMessage(profile, {
          type: "activity",
          title: "Video compartido",
          content: "El enlace del video se copio correctamente."
        })
      );
    } catch (_error) {
      setStatusMessage("No se pudo copiar el enlace.");
    }
  }

  function handleRecMenuAction(action: "save" | "share" | "dismiss" | "report") {
    if (!recMenuVideo) return;

    if (action === "save") {
      logEvent("save_watch_later", { videoId: recMenuVideo.id, source: "watch-menu-save" });
      updateProfile((profile) => {
        const next = toggleWatchLater(profile, recMenuVideo.id);
        return pushInboxMessage(next, {
          type: "activity",
          title: "Guardado desde sugeridos",
          content: recMenuVideo.title
        });
      });
      setStatusMessage("Guardado en Ver mas tarde.");
    }

    if (action === "share") {
      logEvent("share", { videoId: recMenuVideo.id, source: "watch-menu-share" });
      const shareUrl = `${window.location.origin}/watch/${recMenuVideo.id}`;
      void navigator.clipboard.writeText(shareUrl).then(
        () => setStatusMessage("Enlace copiado."),
        () => setStatusMessage("No se pudo copiar el enlace.")
      );
    }

    if (action === "dismiss") {
      logEvent("skip", { videoId: recMenuVideo.id, source: "watch-menu-dismiss" });
      setRecommended((prev) => prev.filter((item) => item.id !== recMenuVideo.id));
      setStatusMessage("Sugerencia ocultada.");
    }

    if (action === "report") {
      logEvent("not_interested", { videoId: recMenuVideo.id, source: "watch-menu-report" });
      setStatusMessage("Reporte enviado.");
      updateProfile((profile) =>
        pushInboxMessage(profile, {
          type: "system",
          title: "Sugerencia reportada",
          content: recMenuVideo.title
        })
      );
    }

    setRecMenuVideo(null);
  }

  function handleNavbarMenuClick() {
    if (window.matchMedia("(max-width: 900px)").matches) {
      setMobileMenuOpen((prev) => !prev);
      return;
    }
    setShowSubscriptionsPanel((prev) => !prev);
  }

  return (
    <div
      className={`app-shell glass-base section-theme-inicio page-enter ${ambientMode && !playbackProfile.isConstrained ? "ambient-mode" : ""}`}
    >
      <Navbar
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        onSubmitSearch={() => {
          const query = searchTerm || "todo";
          logEvent("search_query", { query, source: "watch-search" });
          setStatusMessage(`Filtrando sugeridos por: ${query}`);
        }}
        onMenuClick={handleNavbarMenuClick}
        onVoiceSearch={() => setSearchTerm("React")}
        onCreateClick={handleToggleWatchLater}
        notificationCount={unreadCount}
        onToggleNotifications={() => {
          setShowSubscriptionsPanel((prev) => !prev);
          updateProfile((profile) => markInboxAsRead(profile));
        }}
        onToggleProfile={() => setShowMessagePanel((prev) => !prev)}
      />

      <main className={`watch-layout ${theaterMode ? "theater-layout" : ""}`}>
        <section className="watch-main glass">
          <button className="back-home-btn" type="button" onClick={() => navigate("/")}>
            Volver al inicio
          </button>

          {statusMessage ? <p className="status-inline">{statusMessage}</p> : null}
          {loading ? <p className="empty-state">Cargando video...</p> : null}
          {!loading && error ? <p className="empty-state">{error}</p> : null}
          {!loading && !video ? <p className="empty-state">Video no disponible.</p> : null}

          {!loading && video ? (
            <>
              <div className="cinema-stage glass">
                <div className="cinema-backdrop" aria-hidden="true" />
                <div className="watch-player-shell">
                  <button
                    type="button"
                    className="player-tools-trigger"
                    onClick={() => setShowPlayerTools((prev) => !prev)}
                    aria-expanded={showPlayerTools}
                    aria-controls="player-tools-panel"
                  >
                    <Settings size={15} /> Ajustes
                  </button>
                  <video
                    ref={videoRef}
                    controls
                    autoPlay={!playbackProfile.isConstrained}
                    src={video.videoUrl}
                    poster={video.thumbnail}
                    preload={playbackProfile.isConstrained ? "metadata" : "auto"}
                    playsInline
                    controlsList="nodownload noplaybackrate"
                    onTimeUpdate={handleVideoTimeUpdate}
                    onEnded={handleVideoEnded}
                  />
                  {nextCountdown !== null ? (
                    <div className="autoplay-overlay">
                      <strong>Siguiente en {nextCountdown}s</strong>
                      <p>{filteredRecommended[0]?.title || "Video recomendado"}</p>
                      <div className="autoplay-actions">
                        <button type="button" onClick={() => setNextCountdown(null)}>
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const next = filteredRecommended[0];
                            if (!next) return;
                            setNextCountdown(null);
                            navigate(`/watch/${next.id}`);
                          }}
                        >
                          Ver ahora
                        </button>
                      </div>
                    </div>
                  ) : null}
                  {showPlayerTools ? (
                    <aside id="player-tools-panel" className="player-tools-panel">
                      <h3>Configuracion del reproductor</h3>
                      <p>
                        Tema: {themePreference === "auto" ? `Auto (${resolvedTheme})` : themePreference} | Calidad efectiva: {effectiveQuality}
                      </p>

                      <div className="tools-group">
                        <span>Velocidad</span>
                        <div className="tools-row">
                          {[0.5, 0.75, 1, 1.25, 1.5, 2].map((speed) => (
                            <button
                              key={speed}
                              type="button"
                              className={playbackRate === speed ? "active" : ""}
                              onClick={() => {
                                setPlaybackRate(speed);
                                setStatusMessage(`Velocidad: ${speed}x`);
                              }}
                            >
                              {speed}x
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="tools-group">
                        <span>Calidad</span>
                        <div className="tools-row">
                          {(["Auto", "1080p", "720p", "480p"] as const).map((quality) => (
                            <button
                              key={quality}
                              type="button"
                              className={qualityPreset === quality ? "active" : ""}
                              onClick={() => {
                                setQualityPreset(quality);
                                setStatusMessage(`Calidad: ${quality}`);
                              }}
                            >
                              {quality}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="tools-group">
                        <span>Vista</span>
                        <div className="tools-row">
                          <button
                            type="button"
                            className={captionsEnabled ? "active" : ""}
                            onClick={() => setCaptionsEnabled((prev) => !prev)}
                          >
                            Subtitulos {captionsEnabled ? "ON" : "OFF"}
                          </button>
                          <button
                            type="button"
                            className={ambientMode ? "active" : ""}
                            onClick={() => setAmbientMode((prev) => !prev)}
                          >
                            Ambiente {ambientMode ? "ON" : "OFF"}
                          </button>
                          <button
                            type="button"
                            className={theaterMode ? "active" : ""}
                            onClick={() => setTheaterMode((prev) => !prev)}
                          >
                            Modo cine {theaterMode ? "ON" : "OFF"}
                          </button>
                        </div>
                      </div>

                      <div className="tools-group">
                        <span>Tema</span>
                        <div className="tools-row">
                          <button
                            type="button"
                            className={themePreference === "auto" ? "active" : ""}
                            onClick={() => setThemePreference("auto")}
                          >
                            <Monitor size={13} /> Auto
                          </button>
                          <button
                            type="button"
                            className={themePreference === "light" ? "active" : ""}
                            onClick={() => setThemePreference("light")}
                          >
                            <Sun size={13} /> Diurno
                          </button>
                          <button
                            type="button"
                            className={themePreference === "dark" ? "active" : ""}
                            onClick={() => setThemePreference("dark")}
                          >
                            <Moon size={13} /> Nocturno
                          </button>
                        </div>
                      </div>
                    </aside>
                  ) : null}
                </div>
              </div>

              <h1 className="watch-title">{video.title}</h1>
              {isLiveVideo ? (
                <div className="watch-live-banner">
                  <span className="live-dot" />
                  EN DIRECTO AHORA
                </div>
              ) : null}

              <div className="watch-meta-row">
                <div>
                  <strong>{video.channel}</strong>
                  <p>
                    {video.views} | {video.uploadedAt}
                  </p>
                </div>

                <div className="watch-actions">
                  <button
                    type="button"
                    className={`${liked ? "action-active" : ""} ${uiFx === "like" ? "fx-pop" : ""}`}
                    onClick={handleToggleLike}
                  >
                    <ThumbsUp size={16} /> Me gusta
                  </button>
                  <button
                    type="button"
                    className={`${disliked ? "action-active" : ""} ${uiFx === "dislike" ? "fx-shake" : ""}`}
                    onClick={handleToggleDislike}
                  >
                    <ThumbsDown size={16} /> No me gusta
                  </button>
                  <button type="button" onClick={handleToggleWatchLater}>
                    {inWatchLater ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}
                    {inWatchLater ? "Guardado" : "Ver mas tarde"}
                  </button>
                  <button type="button" onClick={handleShare}>
                    <Share2 size={16} /> Compartir
                  </button>
                  <button type="button" onClick={() => setShowMessagePanel((prev) => !prev)}>
                    <MessageSquare size={16} /> Mensajes
                  </button>
                </div>
              </div>

              <div className="channel-actions-row">
                <button
                  type="button"
                  className={`${currentSubscription.subscribed ? "channel-btn subscribed" : "channel-btn"} ${uiFx === "subscribe" ? "fx-pop" : ""}`}
                  onClick={() => handleToggleSubscribe(video.channel)}
                >
                  {currentSubscription.subscribed ? <UserCheck size={16} /> : <UserPlus size={16} />}
                  {currentSubscription.subscribed ? "Suscrito" : "Suscribirse"}
                </button>
                <button
                  type="button"
                  className={`channel-btn ${uiFx === "bell" ? "fx-ring" : ""}`}
                  onClick={() => handleCycleNotification(video.channel)}
                  disabled={!currentSubscription.subscribed}
                  title={
                    currentSubscription.subscribed
                      ? "Cambiar nivel de notificaciones"
                      : "Suscribete para activar la campana"
                  }
                >
                  {currentSubscription.notify === "all" ? <BellRing size={16} /> : <Bell size={16} />}
                  {notifyLabel(currentSubscription.notify)}
                </button>
                <button
                  type="button"
                  className="channel-btn"
                  onClick={() => setShowSubscriptionsPanel(true)}
                >
                  Ver suscripciones ({subscribedChannels.length})
                </button>
                <button
                  type="button"
                  className={`channel-btn ${autoPlayNext ? "subscribed" : ""}`}
                  onClick={() => setAutoPlayNext((prev) => !prev)}
                >
                  AutoPlay {autoPlayNext ? "ON" : "OFF"}
                </button>
              </div>

              <div className="watch-description">
                <p>
                  Video en seccion <strong>{video.section}</strong> y categoria <strong>{video.category}</strong>.
                </p>
                <p>Perfil sincronizado: historial, likes, suscripciones y mensajes guardados por usuario.</p>
              </div>

              <div className="watch-insights">
                <span>{video.section}</span>
                <span>{video.category}</span>
                <span>{comments.length} comentarios</span>
                <span>{userProfile.history.length} en historial</span>
              </div>

              <section className="watch-comments">
                <header className="watch-comments-header">
                  <h2>Comentarios ({comments.length})</h2>
                  <select
                    value={commentSort}
                    onChange={(event) => setCommentSort(event.target.value as "recent" | "top")}
                  >
                    <option value="recent">Mas recientes</option>
                    <option value="top">Mas valorados</option>
                  </select>
                </header>

                <form className="comment-form" onSubmit={handleSubmitComment}>
                  <input
                    type="text"
                    value={commentAuthor}
                    onChange={(event) => setCommentAuthor(event.target.value)}
                    maxLength={60}
                    placeholder="Tu nombre"
                  />
                  <textarea
                    value={commentText}
                    onChange={(event) => setCommentText(event.target.value)}
                    placeholder="Escribe tu comentario"
                    maxLength={600}
                  />
                  <div className="comment-form-footer">
                    <small>{commentText.length}/600</small>
                    <button type="submit" disabled={publishingComment}>
                      {publishingComment ? "Publicando..." : "Publicar comentario"}
                    </button>
                  </div>
                </form>

                {commentsLoading ? <p className="empty-state">Cargando comentarios...</p> : null}
                {commentsError ? <p className="empty-state">{commentsError}</p> : null}

                <div className="comment-list">
                  {comments.map((comment) => (
                    <article key={comment.id} className="comment-card">
                      <div className="comment-avatar">{comment.author.charAt(0).toUpperCase()}</div>
                      <div className="comment-body">
                        <div className="comment-head">
                          <strong>{comment.author}</strong>
                          <span>{formatCommentDate(comment.createdAt)}</span>
                        </div>
                        <p>{comment.content}</p>
                        <button type="button" onClick={() => handleLikeComment(comment.id)}>
                          Me gusta ({comment.likes})
                        </button>
                      </div>
                    </article>
                  ))}

                  {!commentsLoading && !comments.length ? (
                    <p className="empty-state">Todavia no hay comentarios. Se el primero en opinar.</p>
                  ) : null}
                </div>
              </section>
            </>
          ) : null}
        </section>

        <aside className="watch-recommended">
          <h2>Siguientes videos</h2>
          <div className="watch-rec-list">
            {filteredRecommended.map((item) => (
              <WatchRecommendedCard
                key={item.id}
                item={item}
                isActive={item.id === videoId}
                onNavigate={(targetId) => navigate(`/watch/${targetId}`)}
                onOpenMenu={setRecMenuVideo}
                allowPreview={allowPreview}
              />
            ))}
            {!filteredRecommended.length ? (
              <p className="empty-state">No hay sugerencias para esa busqueda.</p>
            ) : null}
          </div>
        </aside>
      </main>

      <MobileMenuDrawer
        open={mobileMenuOpen}
        activeSection={video?.section || "Inicio"}
        onClose={() => setMobileMenuOpen(false)}
        onSelectSection={(_section) => {
          navigate("/");
        }}
      />

      {showSubscriptionsPanel ? (
        <>
          <button className="panel-overlay" onClick={() => setShowSubscriptionsPanel(false)} />
          <aside className="floating-panel glass channel-panel">
            <header>
              <h3>Canales suscritos</h3>
              <p>Gestiona tus suscripciones y nivel de notificacion.</p>
            </header>
            {!subscribedChannels.length ? (
              <p className="empty-state">Aun no te has suscrito a ningun canal.</p>
            ) : (
              <div className="channel-list">
                {subscribedChannels.map((item) => (
                  <article key={item.channel} className="channel-item">
                    <div>
                      <strong>{item.channel}</strong>
                      <p>{notifyLabel(item.notify)}</p>
                    </div>
                    <div className="channel-item-actions">
                      <button type="button" onClick={() => handleCycleNotification(item.channel)}>
                        Campana
                      </button>
                      <button type="button" onClick={() => handleToggleSubscribe(item.channel)}>
                        Dejar de seguir
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </aside>
        </>
      ) : null}
      {recMenuVideo ? <button className="panel-overlay" onClick={() => setRecMenuVideo(null)} /> : null}

      {showMessagePanel ? (
        <>
          <button className="panel-overlay" onClick={() => setShowMessagePanel(false)} />
          <aside className="floating-panel glass message-panel">
            <header>
              <h3>Mensajes del canal</h3>
              <p>Centro de comunicacion rapido de la comunidad.</p>
            </header>
            <div className="message-thread">
              {currentChannelMessages.map((item, index) => (
                <p key={`${item}-${index}`}>{item}</p>
              ))}
            </div>
            <div className="message-compose">
              <textarea
                value={messageDraft}
                onChange={(event) => setMessageDraft(event.target.value)}
                placeholder="Escribe un mensaje para este canal"
                maxLength={220}
              />
              <button type="button" onClick={handleSendMessage}>
                Enviar
              </button>
            </div>
          </aside>
        </>
      ) : null}

      {recMenuVideo ? (
        <aside className="floating-panel glass quick-menu-panel">
          <header>
            <h3>Mas acciones</h3>
            <p>{recMenuVideo.title}</p>
          </header>
          <nav>
            <button onClick={() => handleRecMenuAction("save")}>Guardar en Ver mas tarde</button>
            <button onClick={() => handleRecMenuAction("share")}>Compartir</button>
            <button onClick={() => handleRecMenuAction("dismiss")}>No me interesa</button>
            <button onClick={() => handleRecMenuAction("report")}>Reportar</button>
          </nav>
        </aside>
      ) : null}
    </div>
  );
}
