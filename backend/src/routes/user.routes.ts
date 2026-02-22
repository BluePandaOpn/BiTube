import { Router } from "express";
import { getUserProfile, upsertUserProfile } from "../controllers/user.controller.js";
import { validateUserId } from "../middleware/validators.js";

const router = Router();

router.get("/:userId/profile", validateUserId, getUserProfile);
router.put("/:userId/profile", validateUserId, upsertUserProfile);

export default router;
