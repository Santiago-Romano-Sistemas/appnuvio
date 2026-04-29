// routes/promotion.routes.js
import { Router } from "express";
import { requireAuth } from "../middlewares/auth.middleware.js";
import {
  listPromotions,
  createPromotion,
  updatePromotion,
  deletePromotion,
} from "../controllers/promotion.controller.js";

const router = Router();

router.get("/promotions", requireAuth, listPromotions);
router.post("/promotions", requireAuth, createPromotion);
router.patch("/promotions/:id", requireAuth, updatePromotion);
router.delete("/promotions/:id", requireAuth, deletePromotion);

export default router;
