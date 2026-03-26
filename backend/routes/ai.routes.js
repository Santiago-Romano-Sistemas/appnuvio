// routes/ai.routes.js
import { Router } from "express";
import { requireAuth } from "../middlewares/auth.middleware.js";
import { chat, menuChat } from "../controllers/ai.controller.js";

const router = Router();

// POST /api/ai/chat  (dueño, requiere auth)
router.post("/chat", requireAuth, chat);

// POST /api/ai/menu-chat/:slug  (comensal, público)
router.post("/menu-chat/:slug", menuChat);

export default router;
