// routes/variantGroup.routes.js
import { Router } from "express";
import { requireAuth } from "../middlewares/auth.middleware.js";
import {
  listVariantGroups, createVariantGroup, updateVariantGroup, deleteVariantGroup,
  addOption, updateOption, deleteOption,
  setGroupProducts,
} from "../controllers/variantGroup.controller.js";

const router = Router();

router.get("/variant-groups",                          requireAuth, listVariantGroups);
router.post("/variant-groups",                         requireAuth, createVariantGroup);
router.patch("/variant-groups/:id",                    requireAuth, updateVariantGroup);
router.delete("/variant-groups/:id",                   requireAuth, deleteVariantGroup);

router.post("/variant-groups/:id/options",             requireAuth, addOption);
router.patch("/variant-groups/:id/options/:optId",     requireAuth, updateOption);
router.delete("/variant-groups/:id/options/:optId",    requireAuth, deleteOption);

router.put("/variant-groups/:id/products",             requireAuth, setGroupProducts);

export default router;
