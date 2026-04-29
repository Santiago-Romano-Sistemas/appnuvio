// routes/flavor.routes.js
import { Router } from "express";
import { requireAuth } from "../middlewares/auth.middleware.js";
import {
  listFlavors,
  createFlavor,
  updateFlavor,
  deleteFlavor,
  reorderFlavors,
} from "../controllers/flavor.controller.js";

const router = Router();

router.get("/flavors", requireAuth, listFlavors);
router.post("/flavors", requireAuth, createFlavor);
router.post("/flavors/reorder", requireAuth, reorderFlavors);
router.put("/flavors/:id", requireAuth, updateFlavor);
router.delete("/flavors/:id", requireAuth, deleteFlavor);

export default router;
