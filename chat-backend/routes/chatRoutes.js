// backend/routes/chatRoutes.js
import express from "express";
import {
  accessChat,
  fetchChats,
  createGroupChat,
  renameGroup,
  addToGroup,
  removeFromGroup,
  deleteChat,
  markChatAsSeen,
} from "../controllers/chatController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

// -------------------- One-on-One Chat --------------------
// POST /api/chat/      -> Start or access a single chat
// GET  /api/chat/      -> Get all chats for the logged-in user
router
  .route("/")
  .post(protect, accessChat)
  .get(protect, fetchChats);

// -------------------- Group Chat --------------------
// POST /api/chat/group -> Create a new group chat
router.route("/group").post(protect, createGroupChat);

// PUT /api/chat/rename -> Rename a group chat
router.route("/rename").put(protect, renameGroup);

// PUT /api/chat/groupadd -> Add a user to a group
router.route("/groupadd").put(protect, addToGroup);

// PUT /api/chat/groupremove -> Remove a user from a group
router.route("/groupremove").put(protect, removeFromGroup);

// -------------------- Mark Chat as Seen --------------------
// PUT /api/chat/:chatId/seen -> Mark messages as read (blue tick logic)
router.route("/:chatId/seen").put(protect, markChatAsSeen);

// -------------------- Delete Chat --------------------
// DELETE /api/chat/:chatId -> Delete a chat
router.route("/:chatId").delete(protect, deleteChat);

export default router;
