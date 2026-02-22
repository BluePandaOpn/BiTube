import { isDatabaseConnected } from "../config/db.js";
import { UserProfile } from "../models/user.model.js";

const demoProfiles = {};

function uniqueStrings(values) {
  return [...new Set((values || []).map((item) => String(item)).filter(Boolean))];
}

function normalizeProfile(userId, payload: any = {}) {
  const createdAt = payload.createdAt || new Date().toISOString();
  const subscriptions = payload.subscriptions || {};
  const channelMessages = payload.channelMessages || {};
  const inbox = Array.isArray(payload.inbox)
    ? payload.inbox
        .filter((item) => item?.id && item?.title && item?.content && item?.createdAt)
        .map((item) => ({
          id: String(item.id),
          title: String(item.title),
          content: String(item.content),
          type:
            item.type === "activity" || item.type === "social" || item.type === "system"
              ? item.type
              : "system",
          createdAt: String(item.createdAt),
          read: Boolean(item.read)
        }))
        .slice(0, 200)
    : [];

  return {
    id: String(payload.id || userId),
    name: payload.name?.toString().trim() || "Usuario BiTube",
    handle: payload.handle?.toString().trim() || "@bitube_user",
    createdAt,
    likedVideoIds: uniqueStrings(payload.likedVideoIds),
    dislikedVideoIds: uniqueStrings(payload.dislikedVideoIds),
    watchLaterVideoIds: uniqueStrings(payload.watchLaterVideoIds),
    history: Array.isArray(payload.history)
      ? payload.history
          .filter((item) => item?.videoId && item?.watchedAt)
          .map((item) => ({ videoId: String(item.videoId), watchedAt: String(item.watchedAt) }))
          .slice(0, 200)
      : [],
    subscriptions,
    channelMessages,
    inbox
  };
}

function getDemoProfile(userId) {
  if (!demoProfiles[userId]) {
    demoProfiles[userId] = normalizeProfile(userId, {});
  }
  return demoProfiles[userId];
}

function transformDbProfile(doc, userId) {
  if (!doc) return normalizeProfile(userId, {});
  return normalizeProfile(userId, {
    id: doc.userId,
    name: doc.name,
    handle: doc.handle,
    createdAt: doc.createdAt?.toISOString(),
    likedVideoIds: doc.likedVideoIds,
    dislikedVideoIds: doc.dislikedVideoIds,
    watchLaterVideoIds: doc.watchLaterVideoIds,
    history: doc.history,
    subscriptions: doc.subscriptions ? Object.fromEntries(doc.subscriptions.entries()) : {},
    channelMessages: doc.channelMessages ? Object.fromEntries(doc.channelMessages.entries()) : {},
    inbox: doc.inbox || []
  });
}

export async function getUserProfile(req, res) {
  try {
    const userId = req.params.userId;

    if (!isDatabaseConnected()) {
      return res.status(200).json({
        profile: getDemoProfile(userId),
        source: "demo"
      });
    }

    const profileDoc = await UserProfile.findOne({ userId });
    return res.status(200).json({
      profile: transformDbProfile(profileDoc, userId),
      source: "database"
    });
  } catch (error) {
    return res.status(500).json({
      message: "No fue posible obtener el perfil de usuario.",
      error: error.message
    });
  }
}

export async function upsertUserProfile(req, res) {
  try {
    const userId = req.params.userId;
    const normalized = normalizeProfile(userId, req.body?.profile || req.body);

    if (!isDatabaseConnected()) {
      demoProfiles[userId] = normalized;
      return res.status(200).json({
        message: "Perfil guardado en modo demo.",
        profile: demoProfiles[userId],
        source: "demo"
      });
    }

    const updated = await UserProfile.findOneAndUpdate(
      { userId },
      {
        userId,
        name: normalized.name,
        handle: normalized.handle,
        likedVideoIds: normalized.likedVideoIds,
        dislikedVideoIds: normalized.dislikedVideoIds,
        watchLaterVideoIds: normalized.watchLaterVideoIds,
        history: normalized.history,
        subscriptions: normalized.subscriptions,
        channelMessages: normalized.channelMessages,
        inbox: normalized.inbox
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    return res.status(200).json({
      message: "Perfil guardado.",
      profile: transformDbProfile(updated, userId),
      source: "database"
    });
  } catch (error) {
    return res.status(500).json({
      message: "No fue posible guardar el perfil de usuario.",
      error: error.message
    });
  }
}
