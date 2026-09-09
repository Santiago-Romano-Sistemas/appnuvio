// routes/ai.routes.js
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { requireAuth } from "../middlewares/auth.middleware.js";
import { requireActiveSubscription } from "../middlewares/subscription.middleware.js";
import { requirePlan } from "../middlewares/plan.middleware.js";
import { chat, menuChat } from "../controllers/ai.controller.js";

const router = Router();

// Rate limit mesero público — 20 req/min por IP
const waiterLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Demasiadas consultas. Esperá un momento e intentá de nuevo." },
});

// BUG-04: rate limit para el chat del dueño autenticado — 60 req/min por IP
const ownerLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Demasiadas consultas. Esperá un momento e intentá de nuevo." },
});

// POST /api/ai/chat  (dueño, requiere auth)
// El asistente es exclusivo del plan Premium: el gate va en el backend, no
// solo en el menu del panel, porque la ruta se puede llamar directo.
router.post("/chat", ownerLimiter, requireAuth, requireActiveSubscription, requirePlan("PREMIUM"), chat);

// POST /api/ai/menu-chat/:slug  (comensal, público)
router.post("/menu-chat/:slug", waiterLimiter, menuChat);

export default router;
