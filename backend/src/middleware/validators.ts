import type { NextFunction, Request, Response } from "express";

function isSafeId(value: string | undefined, maxLength = 80) {
  if (!value) return false;
  return /^[A-Za-z0-9_-]+$/.test(value) && value.length <= maxLength;
}

export function validateVideoId(req: Request, res: Response, next: NextFunction) {
  const value = req.params.id;
  if (!isSafeId(value, 96)) {
    return res.status(400).json({ message: "Identificador de video invalido." });
  }
  return next();
}

export function validateCommentId(req: Request, res: Response, next: NextFunction) {
  const value = req.params.commentId;
  if (!isSafeId(value, 96)) {
    return res.status(400).json({ message: "Identificador de comentario invalido." });
  }
  return next();
}

export function validateUserId(req: Request, res: Response, next: NextFunction) {
  const value = req.params.userId;
  if (!isSafeId(value, 64)) {
    return res.status(400).json({ message: "Identificador de usuario invalido." });
  }
  return next();
}

export function validateCommentPayload(req: Request, res: Response, next: NextFunction) {
  const author = typeof req.body?.author === "string" ? req.body.author.trim() : "";
  const content = typeof req.body?.content === "string" ? req.body.content.trim() : "";

  if (author.length > 60) {
    return res.status(400).json({ message: "El autor no puede superar 60 caracteres." });
  }

  if (!content || content.length < 2 || content.length > 600) {
    return res
      .status(400)
      .json({ message: "El contenido debe tener entre 2 y 600 caracteres." });
  }

  return next();
}

export function validateEventPayload(req: Request, res: Response, next: NextFunction) {
  const userId = typeof req.body?.userId === "string" ? req.body.userId.trim() : "";
  const videoId = typeof req.body?.videoId === "string" ? req.body.videoId.trim() : "";
  const eventType = typeof req.body?.eventType === "string" ? req.body.eventType.trim() : "";
  const value = Number(req.body?.value || 0);
  const allowedTypes = new Set([
    "impression",
    "play_start",
    "watch_progress",
    "watch_complete",
    "like",
    "dislike",
    "save_watch_later",
    "share",
    "search_query",
    "skip",
    "not_interested"
  ]);

  if (!/^[A-Za-z0-9_-]{1,64}$/.test(userId)) {
    return res.status(400).json({ message: "userId invalido." });
  }

  if (videoId && !/^[A-Za-z0-9_-]{1,96}$/.test(videoId)) {
    return res.status(400).json({ message: "videoId invalido." });
  }

  if (!allowedTypes.has(eventType)) {
    return res.status(400).json({ message: "eventType invalido." });
  }

  if (!Number.isFinite(value) || Math.abs(value) > 100000) {
    return res.status(400).json({ message: "value invalido." });
  }

  return next();
}
