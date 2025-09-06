const express = require('express');
const router = express.Router();
const Message = require('../models/messageModel');
const Chat = require('../models/chatModel');
const { protect } = require('../middleware/authMiddleware');

// Get messages for a chat
router.get('/:chatId', protect, async (req, res) => {
  try {
    const messages = await Message.find({ chat: req.params.chatId })
      .populate('sender', 'name pic email')
      .populate('chat');
    res.json(messages);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Send message
router.post('/', protect, async (req, res) => {
  const { content, chatId } = req.body;
  if (!content || !chatId) return res.status(400).send('Content and chatId are required');

  try {
    let message = await Message.create({
      sender: req.user._id,
      content,
      chat: chatId,
    });

    message = await message.populate('sender', 'name pic email').execPopulate();
    message = await message.populate('chat').execPopulate();
    message = await message.populate('chat.users', '-password').execPopulate();

    await Chat.findByIdAndUpdate(chatId, { latestMessage: message._id });

    res.status(201).json(message);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
