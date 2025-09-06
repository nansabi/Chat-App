// routes/messageRoutes.js
import express from "express";
import multer from "multer";
import {
  sendMessage,
  uploadMedia,
  allMessages,
  deleteMessage,
  addReaction,
  markAsRead,
} from "../controllers/messageController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

/* -------------------- MULTER SETUP -------------------- */
const storage = multer.memoryStorage();

const allowedMimeTypes = [
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "video/mp4",
  "video/quicktime",
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "application/pdf",
];

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
  fileFilter: (req, file, cb) => {
    if (allowedMimeTypes.includes(file.mimetype)) cb(null, true);
    else cb(new Error("Unsupported file type"));
  },
});

const uploadMiddleware = (req, res, next) => {
  upload.single("file")(req, res, (err) => {
    if (err) return res.status(400).json({ message: err.message });
    next();
  });
};

/* -------------------- ROUTES -------------------- */

// Send text message
router.post("/", protect, sendMessage);

// Upload media (image, video, audio, PDF)
router.post("/upload", protect, uploadMiddleware, uploadMedia);

// Get all messages for a chat
router.get("/:chatId", protect, allMessages);

// Delete a message
router.delete("/:messageId", protect, deleteMessage);

// Add or toggle reaction
router.put("/:messageId/reaction", protect, addReaction);

// Mark a message as read (blue tick)
router.put("/:messageId/read", protect, markAsRead);

export default router;
