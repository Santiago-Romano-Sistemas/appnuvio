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

const app = express();
const PORT = process.env.PORT || 3001;

// ✅ uploads SIEMPRE en la raíz del backend
const uploadDir = path.join(process.cwd(), "uploads");

// middlewares
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(
  cors({
    origin: process.env.CORS_ORIGIN
      ? process.env.CORS_ORIGIN.split(",")
      : "http://localhost:3000",
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);
app.options(/.*/, cors());

// ✅ servir uploads
app.use("/uploads", express.static(uploadDir));

// health
app.get("/health", (_req, res) => res.json({ ok: true }));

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

// Global error handler — siempre al final, después de todas las rutas
app.use((err, _req, res, _next) => {
  console.error("Unhandled error:", err);
  const status = err.status || err.statusCode || 500;
  res.status(status).json({ message: err.message || "Internal Server Error" });
});

app.listen(PORT, () => {
  console.log(`API en http://localhost:${PORT}`);
});

// Cron: limpiar cuentas PENDING sin pagar después de 7 días (corre a las 3am)
cron.schedule("0 3 * * *", async () => {
  try {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 7);

    const stale = await prisma.business.findMany({
      where: { subscriptionStatus: "PENDING", createdAt: { lt: cutoff }, mpSubscriptionId: null },
      select: { id: true, ownerId: true },
    });

    let deleted = 0;
    for (const biz of stale) {
      await prisma.$transaction(async (tx) => {
        await tx.orderItem.deleteMany({ where: { order: { businessId: biz.id } } });
        await tx.order.deleteMany({ where: { businessId: biz.id } });
        await tx.product.deleteMany({ where: { businessId: biz.id } });
        await tx.section.deleteMany({ where: { businessId: biz.id } });
        await tx.category.deleteMany({ where: { businessId: biz.id } });
        await tx.business.delete({ where: { id: biz.id } });
        await tx.user.delete({ where: { id: biz.ownerId } });
      });
      deleted++;
    }

    if (deleted > 0) console.log(`[cron] ${deleted} cuentas PENDING eliminadas`);
  } catch (e) {
    console.error("[cron] Error limpiando cuentas:", e);
  }
});