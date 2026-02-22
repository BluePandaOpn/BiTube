import { Router } from "express";
import videoRoutes from "./video.routes.js";
import userRoutes from "./user.routes.js";
import { getPlatformConfig } from "../controllers/platform.controller.js";
import { isDatabaseConnected } from "../config/db.js";

const router = Router();

router.get("/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    service: "BiTube API",
    database: isDatabaseConnected() ? "connected" : "demo",
    uptimeSec: Math.floor(process.uptime()),
    timestamp: new Date().toISOString()
  });
});
router.get("/platform/config", getPlatformConfig);

router.use("/videos", videoRoutes);
router.use("/users", userRoutes);

export default router;
