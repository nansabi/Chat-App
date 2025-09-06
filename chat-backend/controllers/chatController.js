// backend/controllers/chatController.js
import asyncHandler from "express-async-handler";
import Chat from "../models/chatModel.js";
import User from "../models/userModel.js";
import Message from "../models/messageModel.js";

// =======================
// Create or Access 1-on-1 Chat
// =======================
export const accessChat = asyncHandler(async (req, res) => {
  const { userId } = req.body;
  if (!userId) {
    res.status(400);
    throw new Error("UserId param not sent with request");
  }

  let isChat = await Chat.find({
    isGroupChat: false,
    $and: [
      { users: { $elemMatch: { $eq: req.user._id } } },
      { users: { $elemMatch: { $eq: userId } } },
    ],
  })
    .populate("users", "-password")
    .populate("latestMessage");

  isChat = await User.populate(isChat, {
    path: "latestMessage.sender",
    select: "name pic email",
  });

  if (isChat.length > 0) {
    res.send(isChat[0]);
  } else {
    const chatData = {
      chatName: "sender",
      isGroupChat: false,
      users: [req.user._id, userId],
    };

    try {
      const createdChat = await Chat.create(chatData);
      const fullChat = await Chat.findOne({ _id: createdChat._id }).populate(
        "users",
        "-password"
      );
      res.status(200).send(fullChat);
    } catch (error) {
      res.status(400);
      throw new Error(error.message);
    }
  }
});

// =======================
// Fetch all Chats for User
// =======================
export const fetchChats = asyncHandler(async (req, res) => {
  try {
    let results = await Chat.find({ users: { $elemMatch: { $eq: req.user._id } } })
      .populate("users", "-password")
      .populate("groupAdmin", "-password")
      .populate("latestMessage")
      .sort({ updatedAt: -1 });

    results = await User.populate(results, {
      path: "latestMessage.sender",
      select: "name pic email",
    });

    res.status(200).send(results);
  } catch (error) {
    res.status(400);
    throw new Error(error.message);
  }
});

// =======================
// Create Group Chat
// =======================
export const createGroupChat = asyncHandler(async (req, res) => {
  const { name, users } = req.body;

  if (!name || !users) {
    res.status(400);
    throw new Error("Please provide group name and users");
  }

  // Parse users if sent as string
  let usersArray = Array.isArray(users) ? users : JSON.parse(users);

  if (usersArray.length < 2) {
    res.status(400);
    throw new Error("At least 2 users are required to form a group chat");
  }

  // Push only the logged-in user's ID, not full object
  usersArray.push(req.user._id);

  try {
    const groupChat = await Chat.create({
      chatName: name,
      users: usersArray,
      isGroupChat: true,
      groupAdmin: req.user._id,
    });

    const fullGroupChat = await Chat.findOne({ _id: groupChat._id })
      .populate("users", "-password")
      .populate("groupAdmin", "-password");

    res.status(201).json(fullGroupChat);
  } catch (error) {
    res.status(400);
    throw new Error(error.message);
  }
});

// =======================
// Rename Group Chat
// =======================
export const renameGroup = asyncHandler(async (req, res) => {
  const { chatId, chatName } = req.body;

  if (!chatId || !chatName) {
    res.status(400);
    throw new Error("Chat ID and new name are required");
  }

  const updatedChat = await Chat.findByIdAndUpdate(
    chatId,
    { chatName },
    { new: true }
  )
    .populate("users", "-password")
    .populate("groupAdmin", "-password");

  if (!updatedChat) {
    res.status(404);
    throw new Error("Chat not found");
  }

  res.json(updatedChat);
});

// =======================
// Add User to Group
// =======================
export const addToGroup = asyncHandler(async (req, res) => {
  const { chatId, userId } = req.body;

  if (!chatId || !userId) {
    res.status(400);
    throw new Error("Chat ID and User ID are required");
  }

  const added = await Chat.findByIdAndUpdate(
    chatId,
    { $addToSet: { users: userId } },
    { new: true }
  )
    .populate("users", "-password")
    .populate("groupAdmin", "-password");

  if (!added) {
    res.status(404);
    throw new Error("Chat not found");
  }

  res.json(added);
});

// =======================
// Remove User from Group
// =======================
export const removeFromGroup = asyncHandler(async (req, res) => {
  const { chatId, userId } = req.body;

  if (!chatId || !userId) {
    res.status(400);
    throw new Error("Chat ID and User ID are required");
  }

  const removed = await Chat.findByIdAndUpdate(
    chatId,
    { $pull: { users: userId } },
    { new: true }
  )
    .populate("users", "-password")
    .populate("groupAdmin", "-password");

  if (!removed) {
    res.status(404);
    throw new Error("Chat not found");
  }

  res.json(removed);
});

// =======================
// Delete Chat by ID
// =======================
export const deleteChat = asyncHandler(async (req, res) => {
  const { chatId } = req.params;

  const chat = await Chat.findById(chatId);
  if (!chat) {
    res.status(404);
    throw new Error("Chat not found");
  }

  if (
    chat.isGroupChat &&
    chat.groupAdmin.toString() !== req.user._id.toString()
  ) {
    res.status(403);
    throw new Error("Only group admin can delete this group");
  }

  if (
    !chat.isGroupChat &&
    !chat.users.map((u) => u.toString()).includes(req.user._id.toString())
  ) {
    res.status(403);
    throw new Error("Not authorized to delete this chat");
  }

  await Message.deleteMany({ chat: chatId });
  await Chat.deleteOne({ _id: chatId });

  res.json({ message: "Chat deleted successfully" });
});

// =======================
// Mark Chat as Seen (Bluetick logic)
// =======================
export const markChatAsSeen = asyncHandler(async (req, res) => {
  const { chatId } = req.params;
  const userId = req.user._id;

  const updated = await Message.updateMany(
    { chat: chatId, readBy: { $ne: userId } },
    { $push: { readBy: userId } }
  );

  res.json({ success: true, updatedCount: updated.modifiedCount });
});
