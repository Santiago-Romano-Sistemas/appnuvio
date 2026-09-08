// server.js
import express from "express";
import cors from "cors";
import "dotenv/config";
import cron from "node-cron";

// Evitar que errores no capturados tiren abajo el proceso
process.on("unhandledRejection", (reason) => {
  console.error("[unhandledRejection]", reason);
});
process.on("uncaughtException", (err) => {
  console.error("[uncaughtException]", err);
});

import path from "path";
import prisma from "./prismaClient.js";
import authRoutes from "./routes/auth.routes.js";
import businessRoutes from "./routes/business.routes.js";
import menuRoutes from "./routes/menu.routes.js";
import categoryRoutes from "./routes/category.routes.js";
import productRoutes from "./routes/product.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import uploadRoutes from "./routes/upload.routes.js";
import sectionRoutes from "./routes/section.routes.js";
import analyticsRoutes from "./routes/analytics.routes.js";
import reviewsRoutes from "./routes/reviews.routes.js";
import aiRoutes from "./routes/ai.routes.js";
import paymentRoutes from "./routes/payment.routes.js";
import linkPageRoutes from "./routes/linkPage.routes.js";
import flavorRoutes from "./routes/flavor.routes.js";
import promotionRoutes from "./routes/promotion.routes.js";
import orderRoutes from "./routes/order.routes.js";
import variantGroupRoutes from "./routes/variantGroup.routes.js";
import redirectRoutes from "./routes/redirect.routes.js";
import cartelRoutes from "./routes/cartel.routes.js";

const app = express();
const PORT = process.env.PORT || 3001;

// Trust proxy: necesario detrás de Render/Railway/Nginx para que
// req.ip y x-forwarded-for se resuelvan correctamente (rate limiters, reviews).
// Configurable por env para no asumir topología en dev.
const TRUST_PROXY = process.env.TRUST_PROXY ?? (process.env.NODE_ENV === "production" ? "1" : "");
if (TRUST_PROXY) {
  const val = /^\d+$/.test(TRUST_PROXY) ? Number(TRUST_PROXY) : TRUST_PROXY;
  app.set("trust proxy", val);
}

// ✅ uploads SIEMPRE en la raíz del backend
const uploadDir = path.join(process.cwd(), "uploads");

// middlewares
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Un solo objeto de opciones para request Y preflight: cuando el OPTIONS se
// respondia con `cors()` por default, la lista de headers permitidos no era la
// misma que la del middleware principal y el navegador rechazaba el preflight
// de las descargas (que mandan Authorization).
const ORIGINS_PERMITIDOS = (process.env.CORS_ORIGIN || "http://localhost:3000")
  .split(",")
  .map((o) => o.trim().replace(/\/+$/, "")) // un espacio o una barra final en la env no puede tirar abajo el CORS
  .filter(Boolean);

const corsOptions = {
  origin(origin, cb) {
    // Sin Origin (curl, health checks, apps nativas) no hay nada que restringir:
    // CORS es una proteccion del navegador, no del servidor.
    if (!origin) return cb(null, true);
    const limpio = origin.trim().replace(/\/+$/, "");
    if (ORIGINS_PERMITIDOS.includes(limpio)) return cb(null, true);
    console.warn(`CORS: origen no permitido -> ${origin}`);
    return cb(null, false);
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  // Sin esto el fetch de las descargas no puede leer el nombre de archivo.
  exposedHeaders: ["Content-Disposition"],
};

app.use(cors(corsOptions));
app.options(/.*/, cors(corsOptions));

// ✅ servir uploads
app.use("/uploads", express.static(uploadDir));

// health
app.get("/health", (_req, res) => res.json({ ok: true }));

// ⚠️ /r/:codigo — ruta pública sin prefijo /api, superficie de latencia crítica
// del módulo Carteles (QR + NFC). Va antes del bloque /api a propósito.
app.use(redirectRoutes);

// ✅ rutas
app.use("/api/auth", authRoutes);
app.use("/api/business", businessRoutes);
app.use("/api/menu", menuRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api", sectionRoutes);

// ABM
app.use("/api", categoryRoutes);
app.use("/api", productRoutes);

// ✅ uploads: POST /api/uploads
app.use("/api", uploadRoutes);

app.use("/api/analytics", analyticsRoutes);
app.use("/api/reviews", reviewsRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/link-pages", linkPageRoutes);
app.use("/api", flavorRoutes);
app.use("/api", promotionRoutes);
app.use("/api", orderRoutes);
app.use("/api", variantGroupRoutes);
app.use("/api", cartelRoutes);

// Global error handler — siempre al final, después de todas las rutas.
// En prod no exponemos err.message para 5xx (puede filtrar detalles de SQL/stack).
app.use((err, _req, res, _next) => {
  console.error("Unhandled error:", err);
  const status = err.status || err.statusCode || 500;
  const isProd = process.env.NODE_ENV === "production";
  const safeMessage =
    status >= 500
      ? isProd ? "Internal Server Error" : (err.message || "Internal Server Error")
      : (err.message || "Request error");
  res.status(status).json({ message: safeMessage });
});

app.listen(PORT, () => {
  console.log(`API en http://localhost:${PORT}`);
});

// Cron: limpiar cuentas PENDING sin pagar después de 7 días (corre a las 3am)
// Deshabilitar con CRON_ENABLED=false en el .env
if (process.env.CRON_ENABLED !== "false") cron.schedule("0 3 * * *", async () => {
  try {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 7);

    const stale = await prisma.business.findMany({
      where: { subscriptionStatus: "PENDING", createdAt: { lt: cutoff }, mpSubscriptionId: null },
      select: { id: true, ownerId: true },
    });

    let deleted = 0;
    for (const biz of stale) {
      // No borrar al user si tiene una LinkPage (producto válido en el ecosistema)
      const hasLinkPage = await prisma.linkPage.findFirst({
        where: { ownerId: biz.ownerId },
        select: { id: true },
      });

      await prisma.$transaction(async (tx) => {
        await tx.orderItem.deleteMany({ where: { order: { businessId: biz.id } } });
        await tx.order.deleteMany({ where: { businessId: biz.id } });
        await tx.product.deleteMany({ where: { businessId: biz.id } });
        await tx.section.deleteMany({ where: { businessId: biz.id } });
        await tx.category.deleteMany({ where: { businessId: biz.id } });
        await tx.business.delete({ where: { id: biz.id } });
        if (!hasLinkPage) {
          await tx.user.delete({ where: { id: biz.ownerId } });
        }
      });
      deleted++;
    }

    if (deleted > 0) console.log(`[cron] ${deleted} businesses PENDING eliminados`);
  } catch (e) {
    console.error("[cron] Error limpiando cuentas:", e);
  }
});