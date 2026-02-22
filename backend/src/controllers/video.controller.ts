import { Video } from "../models/video.model.js";
import { isDatabaseConnected } from "../config/db.js";
import { UserProfile } from "../models/user.model.js";
import { UserEvent } from "../models/userEvent.model.js";

const demoVideos = [
  {
    _id: "demo-1",
    title: "Arquitectura moderna para BiTube",
    thumbnailUrl:
      "https://images.unsplash.com/photo-1516321497487-e288fb19713f?auto=format&fit=crop&w=900&q=80",
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
    channelName: "BiTube Dev",
    section: "Inicio",
    category: "Programacion",
    duration: "12:40",
    uploadedAt: "Hace 2 dias",
    views: 34000,
    tags: ["react", "node", "arquitectura"]
  },
  {
    _id: "demo-2",
    title: "Shorts: tips de UI glass en 30 segundos",
    thumbnailUrl:
      "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=900&q=80",
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4",
    channelName: "Design Shorts",
    section: "Shorts",
    category: "Frontend",
    duration: "0:30",
    uploadedAt: "Hace 3 horas",
    views: 129000,
    tags: ["shorts", "design"]
  },
  {
    _id: "demo-3",
    title: "En vivo: backend escalable con Express y MongoDB",
    thumbnailUrl:
      "https://images.unsplash.com/photo-1484417894907-623942c8ee29?auto=format&fit=crop&w=900&q=80",
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4",
    channelName: "Backend Lab",
    section: "En directo",
    category: "Backend",
    duration: "1:20:10",
    uploadedAt: "En directo",
    views: 7800,
    tags: ["live", "backend"]
  },
  {
    _id: "demo-4",
    title: "Tu biblioteca: organizacion de listas y favoritos",
    thumbnailUrl:
      "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=900&q=80",
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4",
    channelName: "Canal Oficial BiTube",
    section: "Biblioteca",
    category: "Todo",
    duration: "8:12",
    uploadedAt: "Hace 1 semana",
    views: 21400,
    tags: ["biblioteca", "ux"]
  }
];

const demoEventsByUser: Record<string, any[]> = {};

const EVENT_WEIGHT: Record<string, number> = {
  impression: 0.2,
  play_start: 3,
  watch_progress: 0.04,
  watch_complete: 8,
  like: 10,
  dislike: -10,
  save_watch_later: 6,
  share: 5,
  search_query: 2,
  skip: -4,
  not_interested: -12
};

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 24;
const MAX_LIMIT = 60;

function parsePositiveInt(input: unknown, fallback: number) {
  const value = Number(input);
  if (!Number.isFinite(value)) return fallback;
  return Math.max(Math.floor(value), 1);
}

function parsePageLimit(query: Record<string, unknown>, defaultLimit = DEFAULT_LIMIT) {
  const page = parsePositiveInt(query.page, DEFAULT_PAGE);
  const rawLimit = parsePositiveInt(query.limit, defaultLimit);
  const limit = Math.min(rawLimit, MAX_LIMIT);
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

function buildPaginationMeta(total: number, page: number, limit: number) {
  const totalPages = Math.max(Math.ceil(total / limit), 1);
  return {
    total,
    page,
    limit,
    totalPages,
    hasMore: page < totalPages
  };
}

function applyVideoFilters(video, section, category, query) {
  const matchSection = !section || section === "Todo" || video.section === section;
  const matchCategory = !category || category === "Todo" || video.category === category;
  const matchQuery =
    !query ||
    video.title.toLowerCase().includes(query) ||
    video.channelName.toLowerCase().includes(query) ||
    video.tags?.some((tag) => tag.toLowerCase().includes(query));

  return matchSection && matchCategory && matchQuery;
}

function transformVideo(video) {
  return {
    id: String(video._id),
    title: video.title,
    channel: video.channelName,
    views: `${Number(video.views || 0).toLocaleString("es-ES")} visualizaciones`,
    uploadedAt: video.uploadedAt || "Recien subido",
    duration: video.duration || "0:00",
    thumbnail: video.thumbnailUrl,
    videoUrl: video.videoUrl,
    section: video.section || "Inicio",
    category: video.category || "Todo"
  };
}

function eventRecencyMultiplier(isoDate: string) {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 0.6;
  const ageMs = Date.now() - date.getTime();
  const ageDays = Math.max(ageMs / (1000 * 60 * 60 * 24), 0);
  return Math.max(Math.exp(-ageDays / 14), 0.2);
}

function tokenize(input: string) {
  return input
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .map((item) => item.trim())
    .filter((item) => item.length >= 2)
    .slice(0, 24);
}

function boostMap(map: Map<string, number>, key: string, amount: number) {
  if (!key) return;
  map.set(key, (map.get(key) || 0) + amount);
}

function buildAdvancedSignals(profile, sourceVideos = [], events = []) {
  const videoById = new Map(sourceVideos.map((video) => [String(video._id), video]));
  const likedSet = new Set((profile?.likedVideoIds || []).map(String));
  const dislikedSet = new Set((profile?.dislikedVideoIds || []).map(String));
  const historySet = new Set((profile?.history || []).map((item) => String(item.videoId)));
  const watchLaterSet = new Set((profile?.watchLaterVideoIds || []).map(String));
  const subscriptionValues = Object.values(profile?.subscriptions || {}) as any[];
  const subscribedChannels = new Set(
    subscriptionValues.filter((item) => item?.subscribed).map((item) => item.channel)
  );

  const channelAffinity = new Map<string, number>();
  const categoryAffinity = new Map<string, number>();
  const sectionAffinity = new Map<string, number>();
  const tagAffinity = new Map<string, number>();
  const queryAffinity = new Map<string, number>();
  const negativeVideoSet = new Set<string>();

  for (const event of events) {
    const eventType = String(event.eventType || "");
    const eventValue = Number(event.value || 0);
    const recency = eventRecencyMultiplier(String(event.createdAtIso || event.createdAt || new Date()));
    const baseWeight = (EVENT_WEIGHT[eventType] || 0) * recency;
    const weighted = baseWeight + Math.max(Math.min(eventValue, 300), -300) * 0.01;
    const videoId = String(event.videoId || "");
    const video = videoById.get(videoId);
    const context = event.context || {};

    if (eventType === "not_interested" || eventType === "dislike") {
      if (videoId) negativeVideoSet.add(videoId);
    }

    if (video) {
      boostMap(channelAffinity, video.channelName, weighted * 0.9);
      boostMap(categoryAffinity, video.category || "", weighted * 0.8);
      boostMap(sectionAffinity, video.section || "", weighted * 0.6);
      for (const tag of video.tags || []) {
        boostMap(tagAffinity, String(tag).toLowerCase(), weighted * 0.4);
      }
    }

    const queryTokens = tokenize(String(context.query || ""));
    for (const token of queryTokens) {
      boostMap(queryAffinity, token, (EVENT_WEIGHT.search_query || 0) * recency);
    }
  }

  for (const historyItem of profile?.history || []) {
    const video = videoById.get(String(historyItem.videoId));
    if (!video) continue;
    boostMap(channelAffinity, video.channelName, 1.4);
    boostMap(categoryAffinity, video.category || "", 1.1);
    boostMap(sectionAffinity, video.section || "", 0.8);
  }

  return {
    likedSet,
    dislikedSet,
    historySet,
    watchLaterSet,
    subscribedChannels,
    channelAffinity,
    categoryAffinity,
    sectionAffinity,
    tagAffinity,
    queryAffinity,
    negativeVideoSet
  };
}

function scoreVideoCandidate(video, signals, normalizedQuery = "") {
  const id = String(video._id);
  let score = Math.log10(Number(video.views || 0) + 10) * 2.4;

  score += (signals.channelAffinity.get(video.channelName) || 0) * 1.2;
  score += (signals.categoryAffinity.get(video.category || "") || 0) * 1.15;
  score += (signals.sectionAffinity.get(video.section || "") || 0) * 0.85;

  for (const tag of video.tags || []) {
    score += (signals.tagAffinity.get(String(tag).toLowerCase()) || 0) * 0.65;
  }

  if (signals.subscribedChannels.has(video.channelName)) score += 8;
  if (signals.watchLaterSet.has(id)) score += 4;
  if (signals.likedSet.has(id)) score += 9;
  if (signals.historySet.has(id)) score -= 6;
  if (signals.dislikedSet.has(id) || signals.negativeVideoSet.has(id)) score -= 18;

  const title = String(video.title || "").toLowerCase();
  const channel = String(video.channelName || "").toLowerCase();
  if (normalizedQuery) {
    if (title.includes(normalizedQuery)) score += 10;
    if (channel.includes(normalizedQuery)) score += 5;
    for (const token of tokenize(normalizedQuery)) {
      score += (signals.queryAffinity.get(token) || 0) * 0.8;
    }
  }

  return score;
}

function diversifyRankedVideos(rankedVideos) {
  const result = [];
  const usedChannelCount = new Map<string, number>();
  const pending = [...rankedVideos];

  while (pending.length && result.length < rankedVideos.length) {
    let selectedIndex = 0;
    let selectedScore = -Infinity;

    for (let i = 0; i < pending.length; i += 1) {
      const candidate = pending[i];
      const channel = candidate.video.channelName || "";
      const already = usedChannelCount.get(channel) || 0;
      const diversityPenalty = already >= 2 ? already * 6 : already * 2;
      const effective = candidate.score - diversityPenalty;

      if (effective > selectedScore) {
        selectedScore = effective;
        selectedIndex = i;
      }
    }

    const [selected] = pending.splice(selectedIndex, 1);
    result.push(selected);
    const channel = selected.video.channelName || "";
    usedChannelCount.set(channel, (usedChannelCount.get(channel) || 0) + 1);
  }

  return result;
}

function injectExplorationPool(items, limit) {
  if (!items.length) return [];
  const head = items.slice(0, Math.max(Math.floor(limit * 0.8), 1));
  const tail = items.slice(Math.max(Math.floor(limit * 0.8), 1));
  const explorationSize = Math.min(Math.max(Math.floor(limit * 0.15), 1), tail.length, 4);
  const picks = [];
  const used = new Set<number>();

  while (picks.length < explorationSize) {
    const index = Math.floor(Math.random() * tail.length);
    if (used.has(index)) continue;
    used.add(index);
    picks.push(tail[index]);
  }

  return [...head, ...picks].slice(0, limit);
}

async function resolveUserEvents(userId: string, limit = 1200) {
  if (!userId) return [];

  if (isDatabaseConnected()) {
    return UserEvent.find({ userId }).sort({ createdAt: -1 }).limit(limit);
  }

  return (demoEventsByUser[userId] || []).slice(-limit).reverse();
}

async function resolveVideoSource(limit = 48) {
  if (isDatabaseConnected()) {
    const videos = await Video.find()
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
    if (videos.length) {
      return { source: videos, sourceType: "database" };
    }
  }

  return { source: demoVideos, sourceType: "demo" };
}

function buildUserSignals(profile, sourceVideos = []) {
  if (!profile) {
    return {
      likedSet: new Set(),
      historySet: new Set(),
      watchLaterSet: new Set(),
      subscribedChannels: new Set(),
      preferredCategories: new Set(),
      preferredSections: new Set()
    };
  }

  const likedSet = new Set((profile.likedVideoIds || []).map(String));
  const historySet = new Set((profile.history || []).map((item) => String(item.videoId)));
  const watchLaterSet = new Set((profile.watchLaterVideoIds || []).map(String));
  const subscriptionValues = Object.values(profile.subscriptions || {}) as any[];
  const subscribedChannels = new Set(
    subscriptionValues
      .filter((item) => item?.subscribed)
      .map((item) => item.channel)
  );

  const videoById = new Map(sourceVideos.map((video) => [String(video._id), video]));
  const preferredCategories = new Set();
  const preferredSections = new Set();
  for (const watched of profile.history || []) {
    const sourceVideo = videoById.get(String(watched.videoId));
    if (sourceVideo?.category) preferredCategories.add(sourceVideo.category);
    if (sourceVideo?.section) preferredSections.add(sourceVideo.section);
  }

  return {
    likedSet,
    historySet,
    watchLaterSet,
    subscribedChannels,
    preferredCategories,
    preferredSections
  };
}

function rankVideosByUserLogic(videos, signals, query = "") {
  const normalizedQuery = query.toLowerCase().trim();

  return [...videos]
    .map((video, index) => {
      let score = Math.log10(Number(video.views || 0) + 1) * 2;

      if (signals.subscribedChannels.has(video.channelName)) score += 14;
      if (signals.preferredCategories.has(video.category)) score += 8;
      if (signals.preferredSections.has(video.section)) score += 4;
      if (signals.watchLaterSet.has(String(video._id))) score += 6;
      if (signals.likedSet.has(String(video._id))) score += 10;
      if (signals.historySet.has(String(video._id))) score -= 16;

      if (normalizedQuery) {
        const title = video.title.toLowerCase();
        const channel = video.channelName.toLowerCase();
        const tagMatch = video.tags?.some((tag) => tag.toLowerCase().includes(normalizedQuery));
        if (title.includes(normalizedQuery)) score += 15;
        if (channel.includes(normalizedQuery)) score += 9;
        if (tagMatch) score += 7;
      }

      return { video, score, index };
    })
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.index - b.index;
    })
    .map((item) => item.video);
}

export async function getVideos(req, res) {
  try {
    const section = req.query.section?.toString();
    const category = req.query.category?.toString();
    const query = req.query.q?.toString().toLowerCase().trim();
    const { page, limit, skip } = parsePageLimit(req.query, DEFAULT_LIMIT);

    if (isDatabaseConnected()) {
      const filter: Record<string, unknown> = {};
      if (section && section !== "Todo") filter.section = section;
      if (category && category !== "Todo") filter.category = category;
      if (query) {
        filter.$or = [
          { title: { $regex: query, $options: "i" } },
          { channelName: { $regex: query, $options: "i" } },
          { tags: { $elemMatch: { $regex: query, $options: "i" } } }
        ];
      }

      const [rows, total] = await Promise.all([
        Video.find(filter)
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        Video.countDocuments(filter)
      ]);

      return res.status(200).json({
        meta: {
          ...buildPaginationMeta(total, page, limit),
          section: section || "Todo",
          category: category || "Todo",
          source: "database"
        },
        videos: rows.map(transformVideo)
      });
    }

    const filtered = demoVideos.filter((video) => applyVideoFilters(video, section, category, query));
    const paginated = filtered.slice(skip, skip + limit);

    return res.status(200).json({
      meta: {
        ...buildPaginationMeta(filtered.length, page, limit),
        section: section || "Todo",
        category: category || "Todo",
        source: "demo"
      },
      videos: paginated.map(transformVideo)
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return res.status(500).json({
      message: "No fue posible obtener los videos.",
      error: message
    });
  }
}

export async function getRecommendedVideos(req, res) {
  try {
    const userId = req.params.userId?.toString().trim();
    const query = req.query.q?.toString() || "";
    const { page, limit, skip } = parsePageLimit(req.query, DEFAULT_LIMIT);
    const candidatePoolSize = Math.min(Math.max(limit * 10, 120), 1000);
    const { source, sourceType } = await resolveVideoSource(candidatePoolSize);

    let profile = null;
    if (isDatabaseConnected() && userId) {
      profile = await UserProfile.findOne({ userId });
    }

    const events = await resolveUserEvents(userId, 1500);
    const signals = buildAdvancedSignals(profile, source, events);
    const normalizedQuery = query.toLowerCase().trim();
    const scored = source
      .map((video, index) => ({
        video,
        index,
        score: scoreVideoCandidate(video, signals, normalizedQuery)
      }))
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return a.index - b.index;
      });

    const diversified = diversifyRankedVideos(scored);
    const withExploration = injectExplorationPool(diversified, Math.min(candidatePoolSize, 240));
    const ranked = withExploration.map((item) => item.video);
    const total = ranked.length;
    const pageItems = ranked.slice(skip, skip + limit);

    return res.status(200).json({
      meta: {
        ...buildPaginationMeta(total, page, limit),
        strategy: "hybrid-v3-affinity-diversity-exploration",
        eventsUsed: events.length,
        source: sourceType
      },
      videos: pageItems.map(transformVideo)
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return res.status(500).json({
      message: "No fue posible obtener recomendaciones.",
      error: message
    });
  }
}

export async function trackUserEvent(req, res) {
  try {
    const userId = String(req.body?.userId || "");
    const videoId = String(req.body?.videoId || "");
    const eventType = String(req.body?.eventType || "");
    const value = Number(req.body?.value || 0);
    const context = {
      section: String(req.body?.context?.section || ""),
      category: String(req.body?.context?.category || ""),
      source: String(req.body?.context?.source || ""),
      query: String(req.body?.context?.query || ""),
      device: String(req.body?.context?.device || "")
    };
    const payload = {
      userId,
      videoId,
      eventType,
      value,
      context,
      createdAtIso: new Date().toISOString()
    };

    if (isDatabaseConnected()) {
      await UserEvent.create(payload);
      return res.status(201).json({ message: "Evento registrado.", source: "database" });
    }

    if (!demoEventsByUser[userId]) {
      demoEventsByUser[userId] = [];
    }
    demoEventsByUser[userId].push(payload);
    if (demoEventsByUser[userId].length > 3000) {
      demoEventsByUser[userId] = demoEventsByUser[userId].slice(-3000);
    }

    return res.status(201).json({ message: "Evento registrado en modo demo.", source: "demo" });
  } catch (error) {
    return res.status(500).json({
      message: "No fue posible registrar el evento de usuario.",
      error: error.message
    });
  }
}

export async function getVideoById(req, res) {
  try {
    const demoVideo = demoVideos.find((item) => item._id === req.params.id);
    if (demoVideo) {
      return res.status(200).json(transformVideo(demoVideo));
    }

    if (!isDatabaseConnected()) {
      return res.status(404).json({ message: "Video no encontrado en modo demo." });
    }

    const video = await Video.findById(req.params.id);

    if (!video) {
      return res.status(404).json({ message: "Video no encontrado." });
    }

    return res.status(200).json(transformVideo(video));
  } catch (error) {
    return res.status(500).json({
      message: "No fue posible obtener el detalle del video.",
      error: error.message
    });
  }
}

export async function registerView(req, res) {
  try {
    const demoVideo = demoVideos.find((item) => item._id === req.params.id);
    if (demoVideo) {
      demoVideo.views += 1;
      return res.status(200).json({
        message: "Vista registrada en modo demo.",
        views: demoVideo.views
      });
    }

    if (!isDatabaseConnected()) {
      return res.status(404).json({ message: "Video no encontrado en modo demo." });
    }

    const video = await Video.findByIdAndUpdate(
      req.params.id,
      { $inc: { views: 1 } },
      { new: true }
    );

    if (!video) {
      return res.status(404).json({ message: "Video no encontrado." });
    }

    return res.status(200).json({
      message: "Vista registrada.",
      views: video.views
    });
  } catch (error) {
    return res.status(500).json({
      message: "No fue posible registrar la vista.",
      error: error.message
    });
  }
}
