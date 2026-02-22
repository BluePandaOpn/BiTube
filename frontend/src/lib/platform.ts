import { api } from "./api";
import type { PlatformConfig } from "../types/platform";
import type { Video } from "../types/video";
import type { VideoComment } from "../types/comment";
import type { UserProfile } from "../types/user";

interface VideoListResponse {
  videos: Video[];
  meta: {
    total: number;
    section: string;
    category: string;
    source: "database" | "demo";
    page: number;
    limit: number;
    totalPages: number;
    hasMore: boolean;
  };
}

interface RecommendedListResponse {
  videos: Video[];
  meta: {
    total: number;
    strategy: string;
    source: "database" | "demo";
    eventsUsed?: number;
    page: number;
    limit: number;
    totalPages: number;
    hasMore: boolean;
  };
}

interface HealthResponse {
  status: "ok";
  service: string;
  database: "connected" | "demo";
  uptimeSec?: number;
  timestamp?: string;
}

interface CommentListResponse {
  comments: VideoComment[];
  meta: {
    total: number;
    sort: "recent" | "top";
    source: "database" | "demo";
  };
}

export async function fetchPlatformConfig() {
  const { data } = await api.get<PlatformConfig>("/platform/config");
  return data;
}

export async function fetchApiHealth() {
  const { data } = await api.get<HealthResponse>("/health");
  return data;
}

export async function fetchVideos(params: {
  section?: string;
  category?: string;
  q?: string;
  page?: number;
  limit?: number;
}) {
  const { data } = await api.get<VideoListResponse>("/videos", { params });
  return data;
}

export async function fetchVideoById(videoId: string) {
  const { data } = await api.get<Video>(`/videos/${videoId}`);
  return data;
}

export async function fetchVideoComments(videoId: string, sort: "recent" | "top" = "recent") {
  const { data } = await api.get<CommentListResponse>(`/videos/${videoId}/comments`, {
    params: { sort }
  });
  return data;
}

export async function postVideoComment(
  videoId: string,
  payload: { author?: string; content: string }
) {
  const { data } = await api.post<{ message: string; comment: VideoComment }>(
    `/videos/${videoId}/comments`,
    payload
  );
  return data;
}

export async function likeVideoComment(videoId: string, commentId: string) {
  const { data } = await api.patch<{ message: string; comment: VideoComment }>(
    `/videos/${videoId}/comments/${commentId}/like`
  );
  return data;
}

export async function registerVideoView(videoId: string) {
  const { data } = await api.patch<{ message: string; views: number }>(`/videos/${videoId}/views`);
  return data;
}

export async function fetchRecommendedVideos(
  userId: string,
  params?: { q?: string; page?: number; limit?: number }
) {
  const { data } = await api.get<RecommendedListResponse>(`/videos/recommended/${userId}`, {
    params
  });
  return data;
}

export async function trackUserEvent(payload: {
  userId: string;
  videoId?: string;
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
    | "not_interested";
  value?: number;
  context?: {
    section?: string;
    category?: string;
    source?: string;
    query?: string;
    device?: string;
  };
}) {
  const { data } = await api.post<{ message: string; source: "database" | "demo" }>(
    "/videos/events",
    payload
  );
  return data;
}

export async function fetchUserProfile(userId: string) {
  const { data } = await api.get<{ profile: UserProfile; source: "database" | "demo" }>(
    `/users/${userId}/profile`
  );
  return data;
}

export async function saveUserProfileRemote(userId: string, profile: UserProfile) {
  const { data } = await api.put<{ message: string; profile: UserProfile; source: "database" | "demo" }>(
    `/users/${userId}/profile`,
    { profile }
  );
  return data;
}
