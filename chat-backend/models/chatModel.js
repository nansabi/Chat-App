// chatModel.js
import mongoose from "mongoose";

const chatSchema = mongoose.Schema(
  {
    chatName: {
      type: String,
      trim: true,
      required: function () {
        return this.isGroupChat;
      },
    },
    isGroupChat: {
      type: Boolean,
      default: false,
    },
    users: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
      },
    ],
    latestMessage: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Message",
    },
    groupAdmin: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    groupAvatar: {
      type: String,
      default: function () {
        return this.isGroupChat
          ? "https://icon-library.com/images/group-icon-png/group-icon-png-10.jpg"
          : "";
      },
    },
    archived: {
      type: Boolean,
      default: false,
    },
    pinnedMessages: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Message",
      },
    ],
  },
  {
    timestamps: true,
  }
);

// Optional: method to safely return chat info without internal fields
chatSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.__v;
  // Ensure groupAvatar always has a fallback
  if (this.isGroupChat && !obj.groupAvatar) {
    obj.groupAvatar = "https://icon-library.com/images/group-icon-png/group-icon-png-10.jpg";
  }
  return obj;
};

const Chat = mongoose.model("Chat", chatSchema);

export default Chat;
