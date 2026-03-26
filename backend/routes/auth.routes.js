import { Router } from "express";
import rateLimit from "express-rate-limit";
import { login, me, changePassword, forgotPassword, resetPassword } from "../controllers/auth.controller.js";
import { authMiddleware, requireAuth } from "../middlewares/auth.middleware.js";

const router = Router();

// BUG-01: rate limit en login — 10 intentos/15min por IP
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Demasiados intentos. Esperá 15 minutos e intentá de nuevo." },
});

// Rate limit en forgot-password — 5 req/15min por IP
const forgotPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Demasiados intentos. Esperá 15 minutos e intentá de nuevo." },
});

// BUG-03: rate limit en reset-password — 10 req/15min por IP
const resetPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Demasiados intentos. Esperá 15 minutos e intentá de nuevo." },
});

router.post("/login", loginLimiter, login);
router.get("/me", authMiddleware, me);
router.patch("/change-password", requireAuth, changePassword);
router.post("/forgot-password", forgotPasswordLimiter, forgotPassword);
router.post("/reset-password", resetPasswordLimiter, resetPassword);

export default router;
