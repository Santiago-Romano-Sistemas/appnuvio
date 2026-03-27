// routes/payment.routes.js
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { requireAuth } from "../middlewares/auth.middleware.js";
import {
  subscribe,
  getSubscription,
  cancelSubscription,
  mpWebhook,
} from "../controllers/payment.controller.js";

const router = Router();

const subscribeLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  message: { message: "Demasiadas solicitudes. Esperá un momento." },
});

// Rutas autenticadas
router.post("/subscribe", subscribeLimiter, requireAuth, subscribe);
router.get("/subscription", requireAuth, getSubscription);
router.delete("/subscription", requireAuth, cancelSubscription);

// Webhook público — MP lo llama directamente
router.post("/webhook", mpWebhook);

export default router;
