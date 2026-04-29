// routes/order.routes.js
import { Router } from "express";
import { requireAuth } from "../middlewares/auth.middleware.js";
import {
  createOrder,
  listOrders,
  updateOrderStatus,
  deleteOrder,
} from "../controllers/order.controller.js";

const router = Router();

// Público: el menú registra el pedido al hacer checkout
router.post("/orders", createOrder);

// Autenticados: dashboard
router.get("/orders", requireAuth, listOrders);
router.patch("/orders/:id/status", requireAuth, updateOrderStatus);
router.delete("/orders/:id", requireAuth, deleteOrder);

export default router;
