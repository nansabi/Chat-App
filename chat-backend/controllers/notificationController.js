// controllers/notificationController.js
import asyncHandler from "express-async-handler";
import Notification from "../models/notificationModel.js";
import mongoose from "mongoose";

// @desc    Get all notifications for logged-in user
// @route   GET /api/notification
// @access  Private
const getNotifications = asyncHandler(async (req, res) => {
  // Return the array directly (frontend expects an array in `data`)
  const notifications = await Notification.find({ receiver: req.user._id })
    .populate("sender", "name pic email")
    .populate("chat", "chatName isGroupChat")
    .populate("message")
    .sort({ createdAt: -1 });

  res.json(notifications);
});

// @desc    Mark notifications as read (single)
 // @route   PUT /api/notification/:id/read
// @access  Private
const markAsRead = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    res.status(400);
    throw new Error("Invalid notification id");
  }

  const notification = await Notification.findById(id);
  if (!notification) {
    res.status(404);
    throw new Error("Notification not found");
  }

  if (notification.receiver.toString() !== req.user._id.toString()) {
    res.status(401);
    throw new Error("Not authorized to update this notification");
  }

  notification.isRead = true;
  await notification.save();

  // Optionally return unreadCount
  const unreadCount = await Notification.countDocuments({
    receiver: req.user._id,
    isRead: false,
  });

  res.json({ notification, unreadCount });
});

// @desc    Mark all notifications as read
// @route   PUT /api/notification/readall
// @access  Private
const markAllAsRead = asyncHandler(async (req, res) => {
  await Notification.updateMany(
    { receiver: req.user._id, isRead: false },
    { $set: { isRead: true } }
  );

  res.json({ message: "All notifications marked as read", unreadCount: 0 });
});

export { getNotifications, markAsRead, markAllAsRead };
