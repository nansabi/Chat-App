// routes/notificationRoutes.js
import express from "express";
import mongoose from "mongoose";
import { protect } from "../middleware/authMiddleware.js";
import {
  getNotifications,
  markAsRead,
  markAllAsRead,
} from "../controllers/notificationController.js";

const router = express.Router();

router.get("/", protect, getNotifications);
router.put("/:id/read", protect, markAsRead);
router.put("/read-all", protect, markAllAsRead);
router.delete("/clear", protect, async (req, res) => {
  try {
    await mongoose.model("Notification").deleteMany({ receiver: req.user._id });
    res.json({ success: true, message: "All notifications cleared", unreadCount: 0 });
  } catch (err) {
    res.status(500).json({ success: false, message: "Error clearing notifications", error: err.message });
  }
});

export default router;
