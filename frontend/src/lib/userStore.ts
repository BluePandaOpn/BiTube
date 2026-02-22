import type { InboxMessage, UserProfile } from "../types/user";
import type { Video } from "../types/video";

const STORAGE_KEY = "bitube.user.profile.v1";

const defaultProfile: UserProfile = {
  id: "local-main",
  name: "Usuario BiTube",
  handle: "@bitube_user",
  createdAt: new Date().toISOString(),
  likedVideoIds: [],
  dislikedVideoIds: [],
  watchLaterVideoIds: [],
  history: [],
  subscriptions: {},
  channelMessages: {},
  inbox: [
    {
      id: "welcome-1",
      title: "Bienvenido a BiTube",
      content: "Tu centro de mensajes esta activo y sincronizado.",
      type: "system",
      createdAt: new Date().toISOString(),
      read: false
    }
  ]
};

function safeParse(raw: string | null): UserProfile | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    return mergeProfile(parsed);
  } catch (_error) {
    return null;
  }
}

function uniq(items: string[]) {
  return [...new Set(items.filter(Boolean))];
}

function mergeProfile(candidate: Partial<UserProfile>): UserProfile {
  const inbox = Array.isArray(candidate.inbox)
    ? candidate.inbox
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
    : defaultProfile.inbox;

  return {
    id: candidate.id || defaultProfile.id,
    name: candidate.name || defaultProfile.name,
    handle: candidate.handle || defaultProfile.handle,
    createdAt: candidate.createdAt || defaultProfile.createdAt,
    likedVideoIds: uniq(candidate.likedVideoIds || []),
    dislikedVideoIds: uniq(candidate.dislikedVideoIds || []),
    watchLaterVideoIds: uniq(candidate.watchLaterVideoIds || []),
    history: Array.isArray(candidate.history)
      ? candidate.history
          .filter((item) => item?.videoId && item?.watchedAt)
          .slice(0, 200)
      : [],
    subscriptions: candidate.subscriptions || {},
    channelMessages: candidate.channelMessages || {},
    inbox
  };
}

export function normalizeUserProfile(candidate: Partial<UserProfile>) {
  return mergeProfile(candidate);
}

export function loadUserProfile(): UserProfile {
  if (typeof window === "undefined") return defaultProfile;
  const parsed = safeParse(window.localStorage.getItem(STORAGE_KEY));
  if (parsed) return parsed;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(defaultProfile));
  return defaultProfile;
}

export function saveUserProfile(profile: UserProfile): UserProfile {
  const normalized = mergeProfile(profile);
  if (typeof window !== "undefined") {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
  }
  return normalized;
}

export function updateUserProfile(updater: (current: UserProfile) => UserProfile): UserProfile {
  const current = loadUserProfile();
  const next = updater(current);
  return saveUserProfile(next);
}

export function resetUserProfile() {
  return saveUserProfile({
    ...defaultProfile,
    createdAt: new Date().toISOString()
  });
}

export function recordVideoHistory(profile: UserProfile, video: Video): UserProfile {
  const now = new Date().toISOString();
  const withoutCurrent = profile.history.filter((item) => item.videoId !== video.id);
  const history = [{ videoId: video.id, watchedAt: now }, ...withoutCurrent].slice(0, 120);

  return {
    ...profile,
    history
  };
}

export function toggleVideoLike(profile: UserProfile, videoId: string): UserProfile {
  const liked = profile.likedVideoIds.includes(videoId);
  const likedVideoIds = liked
    ? profile.likedVideoIds.filter((id) => id !== videoId)
    : [videoId, ...profile.likedVideoIds];
  const dislikedVideoIds = profile.dislikedVideoIds.filter((id) => id !== videoId);

  return {
    ...profile,
    likedVideoIds: uniq(likedVideoIds),
    dislikedVideoIds: uniq(dislikedVideoIds)
  };
}

export function toggleVideoDislike(profile: UserProfile, videoId: string): UserProfile {
  const disliked = profile.dislikedVideoIds.includes(videoId);
  const dislikedVideoIds = disliked
    ? profile.dislikedVideoIds.filter((id) => id !== videoId)
    : [videoId, ...profile.dislikedVideoIds];
  const likedVideoIds = profile.likedVideoIds.filter((id) => id !== videoId);

  return {
    ...profile,
    dislikedVideoIds: uniq(dislikedVideoIds),
    likedVideoIds: uniq(likedVideoIds)
  };
}

export function toggleWatchLater(profile: UserProfile, videoId: string): UserProfile {
  const watchLaterVideoIds = profile.watchLaterVideoIds.includes(videoId)
    ? profile.watchLaterVideoIds.filter((id) => id !== videoId)
    : [videoId, ...profile.watchLaterVideoIds];

  return {
    ...profile,
    watchLaterVideoIds: uniq(watchLaterVideoIds)
  };
}

export function toggleSubscription(profile: UserProfile, channel: string): UserProfile {
  const current = profile.subscriptions[channel] || { channel, subscribed: false, notify: "none" as const };
  const subscribed = !current.subscribed;

  return {
    ...profile,
    subscriptions: {
      ...profile.subscriptions,
      [channel]: {
        channel,
        subscribed,
        notify: subscribed ? "personalized" : "none"
      }
    }
  };
}

export function cycleSubscriptionNotify(profile: UserProfile, channel: string): UserProfile {
  const current = profile.subscriptions[channel];
  if (!current?.subscribed) return profile;

  const notify =
    current.notify === "none"
      ? "personalized"
      : current.notify === "personalized"
        ? "all"
        : "none";

  return {
    ...profile,
    subscriptions: {
      ...profile.subscriptions,
      [channel]: {
        ...current,
        notify
      }
    }
  };
}

export function pushChannelMessage(profile: UserProfile, channel: string, message: string): UserProfile {
  const current = profile.channelMessages[channel] || [];
  const next = [...current, message].slice(-80);
  return {
    ...profile,
    channelMessages: {
      ...profile.channelMessages,
      [channel]: next
    }
  };
}

export function pushInboxMessage(
  profile: UserProfile,
  message: Omit<InboxMessage, "id" | "createdAt" | "read"> & { id?: string }
): UserProfile {
  const item: InboxMessage = {
    id: message.id || `inbox-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    title: message.title,
    content: message.content,
    type: message.type,
    createdAt: new Date().toISOString(),
    read: false
  };

  return {
    ...profile,
    inbox: [item, ...profile.inbox].slice(0, 200)
  };
}

export function markInboxAsRead(profile: UserProfile, messageId?: string): UserProfile {
  if (!messageId) {
    return {
      ...profile,
      inbox: profile.inbox.map((item) => ({ ...item, read: true }))
    };
  }

  return {
    ...profile,
    inbox: profile.inbox.map((item) => (item.id === messageId ? { ...item, read: true } : item))
  };
}
