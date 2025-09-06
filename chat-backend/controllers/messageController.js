// backend/controllers/messageController.js
import asyncHandler from "express-async-handler";
import mongoose from "mongoose";
import Message from "../models/messageModel.js";
import Notification from "../models/notificationModel.js";
import cloudinary from "../config/cloudinaryConfig.js";

/* -------------------- HELPERS -------------------- */
const detectMediaType = (mimetype) => {
  if (!mimetype) return "document";
  if (mimetype.startsWith("image/")) return "image";
  if (mimetype.startsWith("video/")) return "video";
  if (mimetype.startsWith("audio/")) return "audio";
  return "document";
};

const cloudinaryUploadBuffer = (buffer) =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { resource_type: "auto" },
      (err, result) => (err ? reject(err) : resolve(result))
    );
    stream.end(buffer);
  });

/* -------------------- CONTROLLERS -------------------- */

// ✅ Send text message OR edit existing
const sendMessage = asyncHandler(async (req, res) => {
  if (!req.user?._id) return res.status(401).json({ message: "Unauthorized" });

  const io = req.app.get("io");
  const { content = "", chatId, replyTo, editingMessageId } = req.body;

  if (!chatId || !mongoose.Types.ObjectId.isValid(chatId))
    return res.status(400).json({ message: "Invalid chatId" });

  let messageDoc;

  if (editingMessageId) {
    if (!mongoose.Types.ObjectId.isValid(editingMessageId))
      return res.status(400).json({ message: "Invalid messageId" });

    messageDoc = await Message.findByIdAndUpdate(
      editingMessageId,
      { content, edited: true },
      { new: true }
    );
    if (!messageDoc) return res.status(404).json({ message: "Message not found" });
  } else {
    messageDoc = await Message.create({
      sender: req.user._id,
      content,
      chat: chatId,
      replyTo: replyTo || null,
      deliveryStatus: "sent",
      readBy: [req.user._id],
    });
  }

  const fullMessage = await Message.findById(messageDoc._id)
    .populate("sender", "name avatar")
    .populate({ path: "chat", populate: { path: "users", select: "name avatar" } })
    .populate("reactions.user", "name avatar")
    .populate({ path: "replyTo", populate: { path: "sender", select: "name avatar" } });

  if (!editingMessageId && io && fullMessage?.chat?.users?.length) {
    for (const u of fullMessage.chat.users) {
      const uid = u._id.toString();
      const me = req.user._id.toString();

      if (uid !== me) {
        try {
          await Notification.create({
            sender: req.user._id,
            receiver: u._id,
            chat: fullMessage.chat._id,
            message: fullMessage._id,
          });
        } catch (e) {
          if (e?.code !== 11000) console.error("Notification create error:", e);
        }

        io.to(uid).emit("message received", fullMessage);
        io.to(uid).emit("notification received", {
          _id: fullMessage._id,
          chatId: fullMessage.chat._id,
          message: fullMessage,
          sender: fullMessage.sender,
          isRead: false,
        });

        const unreadCount = await Notification.countDocuments({
          receiver: uid,
          isRead: false,
        });
        io.to(uid).emit("unread count updated", unreadCount);
      }
    }
    io.to(req.user._id.toString()).emit("message sent", fullMessage);
  }

  res.status(editingMessageId ? 200 : 201).json(fullMessage);
});

// ✅ Upload media
const uploadMedia = asyncHandler(async (req, res) => {
  if (!req.user?._id) return res.status(401).json({ message: "Unauthorized" });
  if (!req.file) return res.status(400).json({ message: "No file uploaded" });

  const io = req.app.get("io");
  const { chatId, content = "" } = req.body;

  if (!chatId || !mongoose.Types.ObjectId.isValid(chatId))
    return res.status(400).json({ message: "Invalid chatId" });

  const result = await cloudinaryUploadBuffer(req.file.buffer);
  const type = detectMediaType(req.file.mimetype);

  const messageDoc = await Message.create({
    sender: req.user._id,
    content,
    chat: chatId,
    media: [{ url: result.secure_url, type }],
    deliveryStatus: "sent",
    readBy: [req.user._id],
  });

  const fullMessage = await Message.findById(messageDoc._id)
    .populate("sender", "name avatar")
    .populate({ path: "chat", populate: { path: "users", select: "name avatar" } })
    .populate("reactions.user", "name avatar")
    .populate({ path: "replyTo", populate: { path: "sender", select: "name avatar" } });

  if (io && fullMessage?.chat?.users?.length) {
    for (const u of fullMessage.chat.users) {
      const uid = u._id.toString();
      if (uid !== req.user._id.toString()) {
        try {
          await Notification.create({
            sender: req.user._id,
            receiver: u._id,
            chat: fullMessage.chat._id,
            message: fullMessage._id,
          });
        } catch (e) {
          if (e?.code !== 11000) console.error("Notification create error:", e);
        }

        io.to(uid).emit("message received", fullMessage);
        io.to(uid).emit("notification received", {
          _id: fullMessage._id,
          chatId: fullMessage.chat._id,
          message: fullMessage,
          sender: fullMessage.sender,
          isRead: false,
        });

        const unreadCount = await Notification.countDocuments({
          receiver: uid,
          isRead: false,
        });
        io.to(uid).emit("unread count updated", unreadCount);
      }
    }
    io.to(req.user._id.toString()).emit("message sent", fullMessage);
  }

  res.status(201).json(fullMessage);
});

// ✅ Get all messages for a chat
const allMessages = asyncHandler(async (req, res) => {
  const { chatId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(chatId))
    return res.status(400).json({ message: "Invalid chatId" });

  const messages = await Message.find({ chat: chatId, deleted: { $ne: true } })
    .populate("sender", "name avatar")
    .populate({ path: "chat", populate: { path: "users", select: "name avatar" } })
    .populate("reactions.user", "name avatar")
    .populate({ path: "replyTo", populate: { path: "sender", select: "name avatar" } })
    .sort({ createdAt: 1 });

  res.json(messages);
});

// ✅ Delete message
const deleteMessage = asyncHandler(async (req, res) => {
  if (!req.user?._id) return res.status(401).json({ message: "Unauthorized" });

  const { messageId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(messageId))
    return res.status(400).json({ message: "Invalid messageId" });

  const message = await Message.findById(messageId).populate({
    path: "chat",
    populate: { path: "users", select: "name avatar" },
  });
  if (!message) return res.status(404).json({ message: "Message not found" });

  const senderId = (message.sender._id || message.sender).toString();
  if (senderId !== req.user._id.toString())
    return res.status(403).json({ message: "Not authorized" });

  message.deleted = true;
  await message.save();

  const io = req.app.get("io");
  if (io && message?.chat?.users?.length) {
    for (const u of message.chat.users) {
      io.to(u._id.toString()).emit("delete message", {
        messageId: message._id,
        chatId: message.chat._id,
      });
    }
  }

  const fullMessage = await Message.findById(message._id)
    .populate("sender", "name avatar")
    .populate({ path: "chat", populate: { path: "users", select: "name avatar" } })
    .populate("reactions.user", "name avatar")
    .populate({ path: "replyTo", populate: { path: "sender", select: "name avatar" } });

  res.json(fullMessage);
});

// ✅ Add / Toggle reaction
const addReaction = asyncHandler(async (req, res) => {
  if (!req.user?._id) return res.status(401).json({ message: "Unauthorized" });

  const { messageId } = req.params;
  const { emoji } = req.body;

  if (!emoji) return res.status(400).json({ message: "emoji is required" });
  if (!mongoose.Types.ObjectId.isValid(messageId))
    return res.status(400).json({ message: "Invalid messageId" });

  const message = await Message.findById(messageId);
  if (!message) return res.status(404).json({ message: "Message not found" });

  const userIdStr = req.user._id.toString();

  const existingIndex = message.reactions.findIndex(
    (r) => (r.user._id ? r.user._id.toString() : r.user.toString()) === userIdStr && r.emoji === emoji
  );

  if (existingIndex > -1) {
    // ✅ Toggle off
    message.reactions.splice(existingIndex, 1);
  } else {
    // ✅ Add new
    message.reactions.push({ user: req.user._id, emoji });
  }

  await message.save();

  const fullMessage = await Message.findById(message._id)
    .populate("sender", "name avatar")
    .populate({ path: "chat", populate: { path: "users", select: "name avatar" } })
    .populate("reactions.user", "name avatar")
    .populate({ path: "replyTo", populate: { path: "sender", select: "name avatar" } });

  const io = req.app.get("io");
  if (io && fullMessage?.chat?.users?.length) {
    for (const u of fullMessage.chat.users) {
      io.to(u._id.toString()).emit("reaction updated", fullMessage);
    }
  }

  res.json(fullMessage);
});

// ✅ Mark as read (blue tick)
const markAsRead = asyncHandler(async (req, res) => {
  if (!req.user?._id) return res.status(401).json({ message: "Unauthorized" });

  const { messageId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(messageId))
    return res.status(400).json({ message: "Invalid messageId" });

  const message = await Message.findById(messageId).populate({
    path: "chat",
    populate: { path: "users", select: "name avatar" },
  });
  if (!message) return res.status(404).json({ message: "Message not found" });

  const userId = req.user._id.toString();
  if (!message.readBy?.includes(userId)) {
    message.readBy = [...(message.readBy || []), userId];
    await message.save();
  }

  const io = req.app.get("io");
  if (io && message?.chat?.users?.length) {
    for (const u of message.chat.users) {
      io.to(u._id.toString()).emit("message read", {
        messageId: message._id,
        userId,
      });
    }
  }

  const fullMessage = await Message.findById(message._id)
    .populate("sender", "name avatar")
    .populate({ path: "chat", populate: { path: "users", select: "name avatar" } })
    .populate("reactions.user", "name avatar")
    .populate({ path: "replyTo", populate: { path: "sender", select: "name avatar" } });

  res.json(fullMessage);
});

export {
  sendMessage,
  uploadMedia,
  allMessages,
  deleteMessage,
  addReaction,
  markAsRead,
};
