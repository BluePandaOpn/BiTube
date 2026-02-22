import { Router } from "express";
import {
  getRecommendedVideos,
  getVideoById,
  getVideos,
  registerView,
  trackUserEvent
} from "../controllers/video.controller.js";
import {
  createVideoComment,
  getVideoComments,
  likeVideoComment
} from "../controllers/comment.controller.js";
import {
  validateCommentId,
  validateCommentPayload,
  validateEventPayload,
  validateUserId,
  validateVideoId
} from "../middleware/validators.js";

const router = Router();

router.get("/", getVideos);
router.post("/events", validateEventPayload, trackUserEvent);
router.get("/recommended/:userId", validateUserId, getRecommendedVideos);
router.get("/:id", validateVideoId, getVideoById);
router.patch("/:id/views", validateVideoId, registerView);
router.get("/:id/comments", validateVideoId, getVideoComments);
router.post("/:id/comments", validateVideoId, validateCommentPayload, createVideoComment);
router.patch("/:id/comments/:commentId/like", validateVideoId, validateCommentId, likeVideoComment);

export default router;
