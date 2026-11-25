// routes/order.routes.js
import { Router } from "express";
import { requireAuth } from "../middlewares/auth.middleware.js";
import {
  createOrder,
  listOrders,
  updateOrderStatus,
  deleteOrder,
  getOrderNotifications,
  updateOrderNotifications,
  subscribeOrderPush,
  unsubscribeOrderPush,
  testOrderNotifications,
} from "../controllers/order.controller.js";

const router = Router();

// Público: el menú registra el pedido al hacer checkout
router.post("/orders", createOrder);

// Autenticados: dashboard
router.get("/orders", requireAuth, listOrders);

// Avisos de pedido nuevo (push + mail)
router.get("/orders/notifications", requireAuth, getOrderNotifications);
router.patch("/orders/notifications", requireAuth, updateOrderNotifications);
router.post("/orders/notifications/push", requireAuth, subscribeOrderPush);
router.delete("/orders/notifications/push", requireAuth, unsubscribeOrderPush);
router.post("/orders/notifications/test", requireAuth, testOrderNotifications);
router.patch("/orders/:id/status", requireAuth, updateOrderStatus);
router.delete("/orders/:id", requireAuth, deleteOrder);

export default router;
