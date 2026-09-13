import { Router } from "express";
import { requireAuth } from "../middlewares/auth.middleware.js";
import { requireRole } from "../middlewares/role.middleware.js";
import { listUsers, createUser, createDemoUser, setUserStatus, setUserPlan, setUserPassword, setPaymentAlert, setBusinessActive, adminUpdateUserEmail, deleteUser, markSetupFeePaid, setWeeklyUpdates, setUserLinksPlan, setUserBusinessType } from "../controllers/admin.controller.js";

const router = Router();

router.get("/users", requireAuth, requireRole("SUPERADMIN"), listUsers);
router.post("/users", requireAuth, requireRole("SUPERADMIN"), createUser);
router.post("/users/demo", requireAuth, requireRole("SUPERADMIN"), createDemoUser);
router.patch("/users/:id/status", requireAuth, requireRole("SUPERADMIN"), setUserStatus);
router.patch("/users/:id/plan", requireAuth, requireRole("SUPERADMIN"), setUserPlan);
router.patch("/users/:id/password", requireAuth, requireRole("SUPERADMIN"), setUserPassword);
router.patch("/users/:id/payment-alert", requireAuth, requireRole("SUPERADMIN"), setPaymentAlert);
router.patch("/users/:id/business-active", requireAuth, requireRole("SUPERADMIN"), setBusinessActive);
router.patch("/users/:id/email", requireAuth, requireRole("SUPERADMIN"), adminUpdateUserEmail);
router.delete("/users/:id", requireAuth, requireRole("SUPERADMIN"), deleteUser);
router.patch("/users/:id/setup-fee-paid", requireAuth, requireRole("SUPERADMIN"), markSetupFeePaid);
router.patch("/users/:id/weekly-updates", requireAuth, requireRole("SUPERADMIN"), setWeeklyUpdates);
router.patch("/users/:id/links-plan", requireAuth, requireRole("SUPERADMIN"), setUserLinksPlan);
router.patch("/users/:id/business-type", requireAuth, requireRole("SUPERADMIN"), setUserBusinessType);

export default router;
