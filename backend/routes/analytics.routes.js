// backend/routes/analytics.routes.js
import { Router } from "express";
import rateLimit from "express-rate-limit";
import {
  trackMenuView,
  trackProductClick,
  getAnalyticsSummary,
  getPremiumAnalytics,
} from "../controllers/analytics.controller.js";
import { requireAuth } from "../middlewares/auth.middleware.js";

const router = Router();

// BUG-02: rate limit para tracking público — 30 req/min por IP
const trackingLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
});

// Rutas públicas (para tracking desde el menú público)
router.post("/menu-view/:slug", trackingLimiter, trackMenuView);
router.post("/product-click", trackingLimiter, trackProductClick);

// Rutas autenticadas (para ver estadísticas en el dashboard)
router.get("/business/:businessId/summary", requireAuth, getAnalyticsSummary);
router.get("/business/:businessId/premium", requireAuth, getPremiumAnalytics);

export default router;

// Registrar en server.js:
// import analyticsRoutes from "./routes/analytics.routes.js";
// app.use("/api/analytics", analyticsRoutes);