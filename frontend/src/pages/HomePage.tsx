import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/layout/Navbar";
import Sidebar from "../components/layout/Sidebar";
import MobileBottomNav from "../components/layout/MobileBottomNav";
import MobileMenuDrawer from "../components/layout/MobileMenuDrawer";
import VideoGrid from "../components/videos/VideoGrid";
import {
  fetchApiHealth,
  fetchPlatformConfig,
  fetchRecommendedVideos,
  trackUserEvent,
  fetchVideos,
  registerVideoView
} from "../lib/platform";
import { mockVideos } from "../data/mockVideos";
import { fallbackCategories, fallbackSections, toSectionThemeClass } from "../constants/platform";
import {
  markInboxAsRead,
  pushInboxMessage,
  resetUserProfile,
  saveUserProfile,
  toggleWatchLater,
  recordVideoHistory
} from "../lib/userStore";
import { useUserProfile } from "../hooks/useUserProfile";
import type { Video } from "../types/video";

const accountOptions = [
  { name: "Usuario BiTube", handle: "@bitube_user" },
  { name: "Creador Pro", handle: "@creador_pro" },
  { name: "Viewer Mobile", handle: "@viewer_mobile" }
];
const HOME_PREFS_KEY = "bitube-home-preferences-v1";
const PAGE_SIZE = 24;

function videosByIds(ids: string[], videos: Video[]) {
  const map = new Map(videos.map((video) => [video.id, video]));
  return ids.map((id) => map.get(id)).filter((video): video is Video => Boolean(video));
}

function uniqueIds(ids: string[]) {
  return [...new Set(ids)];
}

function mergeVideosById(current: Video[], incoming: Video[]) {
  if (!current.length) return incoming;
  const seen = new Set(current.map((item) => item.id));
  const next = [...current];
  for (const video of incoming) {
    if (seen.has(video.id)) continue;
    next.push(video);
  }
  return next;
}

interface HomePreferences {
  activeSection: string;
  activeCategory: string;
  sidebarMode: "expanded" | "compact" | "hidden";
  feedMode: "all" | "for-you" | "trending" | "live" | "watch-later";
  sortMode: "relevance" | "views" | "recent";
  searchTerm: string;
}

function readHomePreferences(): Partial<HomePreferences> {
  try {
    const raw = localStorage.getItem(HOME_PREFS_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<HomePreferences>;
  } catch (_error) {
    return {};
  }
}

function parseViewCount(views: string) {
  const normalized = views.toLowerCase().replace(",", ".").trim();
  const match = normalized.match(/(\d+(?:\.\d+)?)/);
  if (!match) return 0;
  const raw = Number(match[1]);
  if (Number.isNaN(raw)) return 0;
  if (normalized.includes(" m ")) return raw * 1_000_000;
  if (normalized.includes(" k ")) return raw * 1_000;
  return raw;
}

function parseUploadedDays(uploadedAt: string) {
  const normalized = uploadedAt.toLowerCase().trim();
  const match = normalized.match(/(\d+)/);
  const value = match ? Number(match[1]) : 1;
  if (normalized.includes("hora")) return Math.max(1, value / 24);
  if (normalized.includes("dia")) return value;
  if (normalized.includes("semana")) return value * 7;
  if (normalized.includes("mes")) return value * 30;
  if (normalized.includes("ano") || normalized.includes("año")) return value * 365;
  return value;
}

export default function HomePage() {
  const [homePrefs] = useState<Partial<HomePreferences>>(() => readHomePreferences());
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState(homePrefs.searchTerm || "");
  const [activeSection, setActiveSection] = useState(homePrefs.activeSection || "Inicio");
  const [activeCategory, setActiveCategory] = useState(homePrefs.activeCategory || "Todo");
  const [openPanel, setOpenPanel] = useState<"profile" | "notifications" | null>(null);
  const [sections, setSections] = useState<string[]>(fallbackSections);
  const [categories, setCategories] = useState<string[]>(fallbackCategories);
  const [videos, setVideos] = useState<Video[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [totalResults, setTotalResults] = useState(0);
  const [sidebarMode, setSidebarMode] = useState<"expanded" | "compact" | "hidden">(
    homePrefs.sidebarMode || "expanded"
  );
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [menuVideo, setMenuVideo] = useState<Video | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [backendStatus, setBackendStatus] = useState<"checking" | "online" | "demo" | "offline">(
    "checking"
  );
  const [feedMode, setFeedMode] = useState<"all" | "for-you" | "trending" | "live" | "watch-later">(
    homePrefs.feedMode || "all"
  );
  const [sortMode, setSortMode] = useState<"relevance" | "views" | "recent">(
    homePrefs.sortMode || "relevance"
  );
  const { userProfile, setUserProfile, updateProfile } = useUserProfile();
  const deviceContext = /Mobi|Android/i.test(navigator.userAgent) ? "mobile" : "desktop";

  async function checkBackendStatus(showMessage = false) {
    try {
      const health = await fetchApiHealth();
      const nextStatus = health.database === "connected" ? "online" : "demo";
      setBackendStatus(nextStatus);
      if (showMessage) {
        setStatusMessage(
          nextStatus === "online" ? "API conectada correctamente." : "API en modo demo."
        );
      }
    } catch (_error) {
      setBackendStatus("offline");
      if (showMessage) {
        setStatusMessage("Backend sin conexion. Seguimos en modo local.");
      }
    }
  }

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
      videoId: payload?.videoId,
      eventType,
      value: payload?.value,
      context: {
        section: activeSection,
        category: activeCategory,
        source: payload?.source || "home",
        query: payload?.query || searchTerm.trim(),
        device: deviceContext
      }
    }).catch(() => {
      // Telemetria no bloqueante.
    });
  }

  useEffect(() => {
    void checkBackendStatus();
    const timer = setInterval(() => {
      void checkBackendStatus();
    }, 30_000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    let mounted = true;

    async function loadConfig() {
      try {
        const config = await fetchPlatformConfig();
        if (!mounted) return;

        if (config.sections?.length) setSections(config.sections);
        if (config.categories?.length) setCategories(config.categories);
      } catch (_error) {
        // Modo local cuando la API no responde.
      }
    }

    void loadConfig();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    const timer = setTimeout(async () => {
      const initialLoad = page === 1;
      if (initialLoad) {
        setLoading(true);
        setError(null);
      } else {
        setLoadingMore(true);
      }

      const usePersonalFeed =
        activeSection === "Historial" ||
        activeSection === "Me gusta" ||
        activeSection === "Biblioteca" ||
        activeSection === "Tu" ||
        activeSection === "Tu canal" ||
        activeSection === "Suscripciones";

      try {
        const isHomeSmartFeed =
          activeSection === "Inicio" && (activeCategory === "Todo" || activeCategory === "Programacion");

        const data = isHomeSmartFeed
          ? await fetchRecommendedVideos(userProfile.id, {
              q: searchTerm.trim() || undefined,
              page,
              limit: PAGE_SIZE
            })
          : await fetchVideos({
              section: usePersonalFeed ? "Todo" : activeSection,
              category: activeCategory,
              q: searchTerm.trim() || undefined,
              page,
              limit: PAGE_SIZE
            });
        if (!mounted) return;
        setBackendStatus((prev) => (prev === "offline" ? "online" : prev));
        setTotalResults(data.meta.total || 0);
        setHasMore(Boolean(data.meta.hasMore));
        setVideos((prev) => (initialLoad ? data.videos : mergeVideosById(prev, data.videos)));
        data.videos.slice(0, 8).forEach((video, index) => {
          logEvent("impression", { videoId: video.id, value: 1 + (12 - index) * 0.02 });
        });
      } catch (_error) {
        if (!mounted) return;
        setBackendStatus("offline");
        if (initialLoad) {
          setError("No fue posible cargar la API. Mostrando contenido local.");
        }
        const query = searchTerm.toLowerCase().trim();
        const filteredLocalVideos = mockVideos.filter((video) => {
          const sectionOk = usePersonalFeed || activeSection === "Todo" || video.section === activeSection;
          const categoryOk = activeCategory === "Todo" || video.category === activeCategory;
          const queryOk =
            !query ||
            video.title.toLowerCase().includes(query) ||
            video.channel.toLowerCase().includes(query);

          return sectionOk && categoryOk && queryOk;
        });
        const start = (page - 1) * PAGE_SIZE;
        const chunk = filteredLocalVideos.slice(start, start + PAGE_SIZE);
        setTotalResults(filteredLocalVideos.length);
        setHasMore(start + PAGE_SIZE < filteredLocalVideos.length);
        setVideos((prev) => (initialLoad ? chunk : mergeVideosById(prev, chunk)));
      } finally {
        if (!mounted) return;
        setLoading(false);
        setLoadingMore(false);
      }
    }, 260);

    return () => {
      mounted = false;
      clearTimeout(timer);
    };
  }, [activeSection, activeCategory, searchTerm, userProfile.id, page]);

  useEffect(() => {
    setPage(1);
    setHasMore(true);
    setTotalResults(0);
    setVideos([]);
  }, [activeSection, activeCategory, searchTerm, userProfile.id]);

  useEffect(() => {
    if (!statusMessage) return;
    const timer = setTimeout(() => setStatusMessage(null), 2400);
    return () => clearTimeout(timer);
  }, [statusMessage]);

  useEffect(() => {
    const payload: HomePreferences = {
      activeSection,
      activeCategory,
      sidebarMode,
      feedMode,
      sortMode,
      searchTerm
    };
    localStorage.setItem(HOME_PREFS_KEY, JSON.stringify(payload));
  }, [activeSection, activeCategory, sidebarMode, feedMode, sortMode, searchTerm]);

  useEffect(() => {
    const onFocus = () => {
      void checkBackendStatus();
    };
    const onOnline = () => {
      void checkBackendStatus(true);
    };
    window.addEventListener("focus", onFocus);
    window.addEventListener("online", onOnline);
    return () => {
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("online", onOnline);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const isTypingElement = (element: EventTarget | null) => {
      if (!(element instanceof HTMLElement)) return false;
      const tag = element.tagName.toLowerCase();
      return tag === "input" || tag === "textarea" || tag === "select" || element.isContentEditable;
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (isTypingElement(event.target)) return;

      if (event.key === "/") {
        event.preventDefault();
        const searchInput = document.getElementById("search") as HTMLInputElement | null;
        searchInput?.focus();
        searchInput?.select();
        return;
      }

      if (event.key.toLowerCase() === "s") {
        event.preventDefault();
        handleToggleSidebar();
        return;
      }

      if (event.key.toLowerCase() === "r") {
        event.preventDefault();
        void checkBackendStatus(true);
        return;
      }

      const feedByKey: Record<string, HomePreferences["feedMode"]> = {
        "1": "all",
        "2": "for-you",
        "3": "trending",
        "4": "live",
        "5": "watch-later"
      };
      const nextFeed = feedByKey[event.key];
      if (nextFeed) {
        event.preventDefault();
        setFeedMode(nextFeed);
        setStatusMessage(`Modo feed: ${nextFeed}`);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handleToggleSidebar]);

  const sectionClasses = useMemo(
    () => `app-shell glass-base ${toSectionThemeClass(activeSection)}`,
    [activeSection]
  );

  const subscribedChannels = useMemo(() => {
    return Object.values(userProfile.subscriptions)
      .filter((item) => item.subscribed)
      .map((item) => item.channel);
  }, [userProfile.subscriptions]);

  const uiVideos = useMemo(() => {
    if (activeSection === "Historial") {
      return videosByIds(
        userProfile.history.map((item) => item.videoId),
        videos
      );
    }

    if (activeSection === "Me gusta") {
      return videosByIds(userProfile.likedVideoIds, videos);
    }

    if (activeSection === "Biblioteca" || activeSection === "Tu" || activeSection === "Tu canal") {
      const libraryIds = uniqueIds([
        ...userProfile.watchLaterVideoIds,
        ...userProfile.likedVideoIds,
        ...userProfile.history.map((item) => item.videoId)
      ]);
      return videosByIds(
        libraryIds,
        videos
      );
    }

    if (activeSection === "Suscripciones") {
      return videos.filter((video) => subscribedChannels.includes(video.channel));
    }

    return videos;
  }, [activeSection, subscribedChannels, userProfile, videos]);

  const preparedVideos = useMemo(() => {
    const watchLaterSet = new Set(userProfile.watchLaterVideoIds);
    const likedSet = new Set(userProfile.likedVideoIds);
    const watchedSet = new Set(userProfile.history.map((item) => item.videoId));

    let base = uiVideos;
    if (feedMode === "watch-later") {
      base = uiVideos.filter((video) => watchLaterSet.has(video.id));
    } else if (feedMode === "live") {
      base = uiVideos.filter(
        (video) => video.section === "En directo" || video.uploadedAt.toLowerCase().includes("directo")
      );
    } else if (feedMode === "for-you") {
      base = [...uiVideos].sort((a, b) => {
        const scoreA =
          (subscribedChannels.includes(a.channel) ? 2.2 : 0) +
          (likedSet.has(a.id) ? 1.6 : 0) +
          (watchedSet.has(a.id) ? 1 : 0) +
          parseViewCount(a.views) / 200_000 -
          parseUploadedDays(a.uploadedAt) / 50;
        const scoreB =
          (subscribedChannels.includes(b.channel) ? 2.2 : 0) +
          (likedSet.has(b.id) ? 1.6 : 0) +
          (watchedSet.has(b.id) ? 1 : 0) +
          parseViewCount(b.views) / 200_000 -
          parseUploadedDays(b.uploadedAt) / 50;
        return scoreB - scoreA;
      });
    } else if (feedMode === "trending") {
      base = [...uiVideos].sort((a, b) => {
        const trendA = parseViewCount(a.views) / Math.max(1, parseUploadedDays(a.uploadedAt));
        const trendB = parseViewCount(b.views) / Math.max(1, parseUploadedDays(b.uploadedAt));
        return trendB - trendA;
      });
    }

    if (sortMode === "views") {
      return [...base].sort((a, b) => parseViewCount(b.views) - parseViewCount(a.views));
    }

    if (sortMode === "recent") {
      return [...base].sort((a, b) => parseUploadedDays(a.uploadedAt) - parseUploadedDays(b.uploadedAt));
    }

    return base;
  }, [uiVideos, feedMode, sortMode, userProfile.watchLaterVideoIds, userProfile.likedVideoIds, userProfile.history, subscribedChannels]);

  const notifications = useMemo(() => {
    const items: string[] = [];
    if (userProfile.history[0]) {
      items.push(`Continuar viendo: video ${userProfile.history[0].videoId}`);
    }
    if (userProfile.watchLaterVideoIds.length) {
      items.push(`Tienes ${userProfile.watchLaterVideoIds.length} videos en Ver mas tarde.`);
    }
    if (subscribedChannels.length) {
      items.push(`Canales suscritos activos: ${subscribedChannels.join(", ")}.`);
    }
    if (!items.length) {
      items.push("Empieza a ver videos para generar recomendaciones personalizadas.");
    }
    return items;
  }, [subscribedChannels, userProfile.history, userProfile.watchLaterVideoIds.length]);
  const unreadCount = useMemo(
    () => userProfile.inbox.filter((message) => !message.read).length,
    [userProfile.inbox]
  );

  async function handlePlayVideo(video: Video) {
    logEvent("play_start", { videoId: video.id });
    updateProfile((prev) =>
      pushInboxMessage(recordVideoHistory(prev, video), {
        type: "activity",
        title: "Reproduccion iniciada",
        content: `Empezaste a ver: ${video.title}`
      })
    );

    navigate(`/watch/${video.id}`);
    try {
      await registerVideoView(video.id);
    } catch (_error) {
      // No bloquea navegacion.
    }
  }

  function handleToggleWatchLater(video: Video) {
    updateProfile((current) => {
      const next = toggleWatchLater(current, video.id);
      const added = next.watchLaterVideoIds.includes(video.id);
      if (added) logEvent("save_watch_later", { videoId: video.id });
      setStatusMessage(added ? "Video guardado en Ver mas tarde." : "Video removido de Ver mas tarde.");
      return pushInboxMessage(next, {
        type: "activity",
        title: added ? "Guardado en Ver mas tarde" : "Removido de Ver mas tarde",
        content: `${video.title}`
      });
    });
  }

  function handleChangeAccount() {
    const currentIndex = accountOptions.findIndex((item) => item.handle === userProfile.handle);
    const nextIndex = currentIndex >= 0 ? (currentIndex + 1) % accountOptions.length : 0;
    const account = accountOptions[nextIndex];
    const next = saveUserProfile({
      ...userProfile,
      name: account.name,
      handle: account.handle,
      inbox: [
        {
          id: `account-${Date.now()}`,
          title: "Cuenta cambiada",
          content: `Sesion activa: ${account.handle}`,
          type: "system" as const,
          createdAt: new Date().toISOString(),
          read: false
        },
        ...userProfile.inbox
      ].slice(0, 200)
    });
    setUserProfile(next);
    setStatusMessage(`Cuenta activa: ${account.handle}`);
  }

  function handleSignOut() {
    const next = resetUserProfile();
    setUserProfile(next);
    setStatusMessage("Sesion local reiniciada.");
  }

  function handleCreateAction() {
    const first = videos[0];
    if (!first) return;
    handleToggleWatchLater(first);
  }

  function handleToggleSidebar() {
    setSidebarMode((prev) => {
      if (prev === "expanded") {
        setStatusMessage("Panel izquierdo en modo compacto.");
        return "compact";
      }
      if (prev === "compact") {
        setStatusMessage("Panel izquierdo oculto.");
        return "hidden";
      }
      setStatusMessage("Panel izquierdo expandido.");
      return "expanded";
    });
  }

  function handleNavbarMenuClick() {
    if (window.matchMedia("(max-width: 900px)").matches) {
      setMobileMenuOpen((prev) => !prev);
      return;
    }
    handleToggleSidebar();
  }

  function handleVideoMenuAction(action: "save" | "share" | "dismiss" | "report") {
    if (!menuVideo) return;

    if (action === "save") {
      handleToggleWatchLater(menuVideo);
    }

    if (action === "share") {
      logEvent("share", { videoId: menuVideo.id });
      const shareUrl = `${window.location.origin}/watch/${menuVideo.id}`;
      void navigator.clipboard.writeText(shareUrl).then(
        () => setStatusMessage("Enlace copiado."),
        () => setStatusMessage("No se pudo copiar el enlace.")
      );
      updateProfile((profile) =>
        pushInboxMessage(profile, {
          type: "activity",
          title: "Video compartido",
          content: menuVideo.title
        })
      );
    }

    if (action === "dismiss") {
      logEvent("skip", { videoId: menuVideo.id });
      setVideos((prev) => prev.filter((item) => item.id !== menuVideo.id));
      setTotalResults((prev) => Math.max(prev - 1, 0));
      setStatusMessage("Ocultamos este video de tu feed.");
      updateProfile((profile) =>
        pushInboxMessage(profile, {
          type: "activity",
          title: "No me interesa",
          content: `Se oculto: ${menuVideo.title}`
        })
      );
    }

    if (action === "report") {
      logEvent("not_interested", { videoId: menuVideo.id, source: "home-menu-report" });
      setStatusMessage("Reporte enviado. Gracias.");
      updateProfile((profile) =>
        pushInboxMessage(profile, {
          type: "system",
          title: "Contenido reportado",
          content: menuVideo.title
        })
      );
    }

    setMenuVideo(null);
  }

  const isPersonalSection =
    activeSection === "Historial" ||
    activeSection === "Me gusta" ||
    activeSection === "Biblioteca" ||
    activeSection === "Tu" ||
    activeSection === "Tu canal" ||
    activeSection === "Suscripciones";

  return (
    <div className={`${sectionClasses} page-enter`}>
      <Navbar
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        onSubmitSearch={() => {
          const query = searchTerm.trim() || "todo";
          logEvent("search_query", { query, source: "home-search" });
          setStatusMessage(`Buscando: "${query}"`);
          updateProfile((profile) =>
            pushInboxMessage(profile, {
              type: "activity",
              title: "Busqueda ejecutada",
              content: `Consulta: ${query}`
            })
          );
        }}
        onMenuClick={handleNavbarMenuClick}
        onVoiceSearch={() => {
          setSearchTerm("en vivo");
          setActiveSection("En directo");
          setStatusMessage("Busqueda por voz simulada: En directo.");
          updateProfile((profile) =>
            pushInboxMessage(profile, {
              type: "activity",
              title: "Busqueda por voz",
              content: "Se activo el modo En directo."
            })
          );
        }}
        onCreateClick={handleCreateAction}
        notificationCount={unreadCount}
        onToggleNotifications={() => {
          setOpenPanel((prev) => (prev === "notifications" ? null : "notifications"));
          updateProfile((profile) => markInboxAsRead(profile));
        }}
        onToggleProfile={() => setOpenPanel((prev) => (prev === "profile" ? null : "profile"))}
      />

      <div className={`content-shell sidebar-${sidebarMode}`}>
        <Sidebar
          activeSection={activeSection}
          onSelectSection={(section) => {
            setActiveSection(section);
            setActiveCategory("Todo");
          }}
        />

        <main className="main-content">
          <div className="section-header glass">
            <h2>{activeSection}</h2>
            <p>
              {isPersonalSection
                ? `Vista personalizada para ${userProfile.handle}.`
                : "Apartado activo con identidad visual propia y estilo glass."}
            </p>
            <p className="shortcut-hint">Atajos: `/` buscar, `S` panel, `R` reconectar API, `1-5` modo feed.</p>
            {statusMessage ? <small className="status-pill">{statusMessage}</small> : null}
          </div>

          <div className="topics-row">
            {categories.map((category) => (
              <button
                key={category}
                className={`topic-chip ${activeCategory === category ? "active" : ""}`}
                type="button"
                onClick={() => setActiveCategory(category)}
              >
                {category}
              </button>
            ))}
          </div>

          <div className="feed-toolbar glass">
            <div className="feed-mode-row">
              <button
                type="button"
                className={feedMode === "all" ? "active" : ""}
                onClick={() => setFeedMode("all")}
              >
                Todo
              </button>
              <button
                type="button"
                className={feedMode === "for-you" ? "active" : ""}
                onClick={() => setFeedMode("for-you")}
              >
                Para ti
              </button>
              <button
                type="button"
                className={feedMode === "trending" ? "active" : ""}
                onClick={() => setFeedMode("trending")}
              >
                Tendencia
              </button>
              <button
                type="button"
                className={feedMode === "live" ? "active" : ""}
                onClick={() => setFeedMode("live")}
              >
                En directo
              </button>
              <button
                type="button"
                className={feedMode === "watch-later" ? "active" : ""}
                onClick={() => setFeedMode("watch-later")}
              >
                Ver mas tarde
              </button>
            </div>
            <div className="feed-sort-row">
              <label htmlFor="sort-mode">Orden</label>
              <select
                id="sort-mode"
                value={sortMode}
                onChange={(event) => setSortMode(event.target.value as "relevance" | "views" | "recent")}
              >
                <option value="relevance">Relevancia</option>
                <option value="views">Mas vistas</option>
                <option value="recent">Mas recientes</option>
              </select>
              <span className={`backend-status-pill ${backendStatus}`}>
                API:{" "}
                {backendStatus === "online"
                  ? "Online"
                  : backendStatus === "demo"
                    ? "Demo"
                    : backendStatus === "checking"
                      ? "Verificando"
                      : "Offline"}
              </span>
              <button type="button" className="backend-check-btn" onClick={() => void checkBackendStatus(true)}>
                Reintentar API
              </button>
            </div>
          </div>

          <VideoGrid
            videos={preparedVideos}
            loading={loading}
            error={error}
            onPlay={handlePlayVideo}
            onToggleWatchLater={handleToggleWatchLater}
            onOpenMenu={setMenuVideo}
            watchLaterIds={userProfile.watchLaterVideoIds}
          />
          {totalResults > 0 ? (
            <div className="feed-pagination">
              <small>
                Mostrando {preparedVideos.length} de {totalResults} videos
              </small>
              {hasMore ? (
                <button
                  type="button"
                  className="backend-check-btn"
                  disabled={loadingMore}
                  onClick={() => setPage((prev) => prev + 1)}
                >
                  {loadingMore ? "Cargando..." : "Cargar mas"}
                </button>
              ) : (
                <small>No hay mas resultados.</small>
              )}
            </div>
          ) : null}
        </main>
      </div>

      <MobileBottomNav
        activeSection={activeSection}
        onSelectSection={(section) => {
          setActiveSection(section);
          setActiveCategory("Todo");
        }}
      />

      <MobileMenuDrawer
        open={mobileMenuOpen}
        activeSection={activeSection}
        onClose={() => setMobileMenuOpen(false)}
        onSelectSection={(section) => {
          setActiveSection(section);
          setActiveCategory("Todo");
        }}
      />

      {openPanel ? <button className="panel-overlay" onClick={() => setOpenPanel(null)} /> : null}
      {menuVideo ? <button className="panel-overlay" onClick={() => setMenuVideo(null)} /> : null}

      {openPanel === "profile" ? (
        <aside className="floating-panel glass">
          <header>
            <h3>Tu cuenta</h3>
            <p>{userProfile.handle}</p>
          </header>
          <div className="account-stats">
            <span>Historial: {userProfile.history.length}</span>
            <span>Me gusta: {userProfile.likedVideoIds.length}</span>
            <span>Ver mas tarde: {userProfile.watchLaterVideoIds.length}</span>
          </div>
          <nav>
            {sections.map((section) => (
              <button
                key={section}
                className={activeSection === section ? "active" : ""}
                onClick={() => {
                  setActiveSection(section);
                  setOpenPanel(null);
                }}
              >
                {section}
              </button>
            ))}
            <button onClick={handleChangeAccount}>Cambiar cuenta</button>
            <button onClick={handleSignOut}>Cerrar sesion</button>
          </nav>
        </aside>
      ) : null}

      {openPanel === "notifications" ? (
        <aside className="floating-panel glass notifications-panel">
          <header>
            <h3>Centro de mensajes</h3>
            <p>Bandeja de actividad y eventos del sistema.</p>
          </header>
          <div className="messages-list">
            {userProfile.inbox.map((item) => (
              <article key={item.id} className={`message-item ${item.read ? "" : "unread"}`}>
                <div className="message-item-head">
                  <strong>{item.title}</strong>
                  <small>{new Date(item.createdAt).toLocaleTimeString("es-ES")}</small>
                </div>
                <p>{item.content}</p>
              </article>
            ))}
          </div>
          {notifications.map((item, index) => (
            <div key={`${item}-${index}`} className="notification-item">
              <strong>BiTube</strong>
              <span>{item}</span>
            </div>
          ))}
        </aside>
      ) : null}

      {menuVideo ? (
        <aside className="floating-panel glass quick-menu-panel">
          <header>
            <h3>Acciones</h3>
            <p>{menuVideo.title}</p>
          </header>
          <nav>
            <button onClick={() => handleVideoMenuAction("save")}>Guardar en Ver mas tarde</button>
            <button onClick={() => handleVideoMenuAction("share")}>Compartir</button>
            <button onClick={() => handleVideoMenuAction("dismiss")}>No me interesa</button>
            <button onClick={() => handleVideoMenuAction("report")}>Reportar</button>
          </nav>
        </aside>
      ) : null}
    </div>
  );
}
