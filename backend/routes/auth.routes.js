import { Router } from "express";
import rateLimit from "express-rate-limit";
import { register, login, me, changePassword, forgotPassword, resetPassword, googleAuth } from "../controllers/auth.controller.js";
import { authMiddleware, requireAuth } from "../middlewares/auth.middleware.js";
import { t } from "../lib/i18n.js";

const router = Router();

// BUG-01: rate limit en login — 10 intentos/15min por IP
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({ message: t("auth.rate_limit", { minutes: 15 }, req) });
  },
});

// Rate limit en forgot-password — 5 req/15min por IP
const forgotPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({ message: t("auth.rate_limit", { minutes: 15 }, req) });
  },
});

// BUG-03: rate limit en reset-password — 10 req/15min por IP
const resetPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({ message: t("auth.rate_limit", { minutes: 15 }, req) });
  },
});

const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({ message: t("auth.rate_limit", { minutes: 60 }, req) });
  },
});

router.post("/register", registerLimiter, register);
router.post("/login", loginLimiter, login);
router.get("/me", authMiddleware, me);
router.patch("/change-password", requireAuth, changePassword);
router.post("/forgot-password", forgotPasswordLimiter, forgotPassword);
router.post("/reset-password", resetPasswordLimiter, resetPassword);
router.post("/google", loginLimiter, googleAuth);

export default router;
