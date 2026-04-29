// routes/linkPage.routes.js
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { requireAuth } from "../middlewares/auth.middleware.js";
import { requireActiveLinkPage } from "../middlewares/linkPageSubscription.middleware.js";
import {
  getMyLinkPage,
  upsertMyLinkPage,
  createBlock,
  updateBlock,
  deleteBlock,
  reorderBlocks,
  getPublicLinkPage,
  trackView,
  trackClick,
  getLinkPageAnalytics,
} from "../controllers/linkPage.controller.js";

const router = Router();

// Rate limits para endpoints públicos de tracking (evita inflado de métricas)
const trackLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Demasiadas solicitudes. Probá en un momento." },
});

// ── Rutas autenticadas (dueño de la page) ──────────────────────
router.get("/me", requireAuth, getMyLinkPage);
router.put("/me", requireAuth, upsertMyLinkPage);

router.post("/me/blocks", requireAuth, requireActiveLinkPage, createBlock);
router.put("/me/blocks/:id", requireAuth, requireActiveLinkPage, updateBlock);
router.delete("/me/blocks/:id", requireAuth, requireActiveLinkPage, deleteBlock);
router.post("/me/blocks/reorder", requireAuth, requireActiveLinkPage, reorderBlocks);

router.get("/me/analytics", requireAuth, getLinkPageAnalytics);

// ── Rutas públicas (no auth) ──────────────────────────────────
router.get("/:slug", getPublicLinkPage);
router.post("/:slug/view", trackLimiter, trackView);
router.post("/:slug/click/:blockId", trackLimiter, trackClick);

export default router;
