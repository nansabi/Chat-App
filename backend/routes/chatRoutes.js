const express = require('express');
const router = express.Router();
const Chat = require('../models/chatModel');
const Message = require('../models/messageModel');
const { protect } = require('../middleware/authMiddleware'); // assume you have auth middleware

// Get all chats for logged-in user
router.get('/', protect, async (req, res) => {
  try {
    const chats = await Chat.find({ users: req.user._id })
      .populate('users', '-password')
      .populate('latestMessage')
      .sort({ updatedAt: -1 });
    res.json(chats);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create new chat (1-on-1)
router.post('/', protect, async (req, res) => {
  const { userId } = req.body; // userId to chat with
  if (!userId) return res.status(400).send('UserId is required');

  try {
    let chat = await Chat.findOne({
      isGroupChat: false,
      users: { $all: [req.user._id, userId] },
    });

    if (chat) return res.json(chat);

    chat = await Chat.create({
      chatName: 'sender',
      users: [req.user._id, userId],
    });

    const fullChat = await Chat.findById(chat._id).populate('users', '-password');
    res.status(201).json(fullChat);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
