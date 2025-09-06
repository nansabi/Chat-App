import mongoose from "mongoose";

/* -------------------- Reaction Sub-schema -------------------- */
const reactionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    emoji: {
      type: String,
      required: true,
      trim: true,
    },
  },
  { _id: false }
);

/* -------------------- Media Sub-schema -------------------- */
const mediaSchema = new mongoose.Schema(
  {
    url: {
      type: String,
      required: true,
      trim: true,
    },
    type: {
      type: String,
      enum: ["image", "video", "audio", "document"],
      required: true,
    },
  },
  { _id: false }
);

/* -------------------- Message Schema -------------------- */
const messageSchema = new mongoose.Schema(
  {
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    content: {
      type: String,
      trim: true,
      default: "",
    },

    chat: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Chat",
      required: true,
    },

    // Reply support
    replyTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Message",
      default: null,
    },

    // Forward support
    forwarded: {
      type: Boolean,
      default: false,
    },

    // Reactions
    reactions: {
      type: [reactionSchema],
      default: [],
    },

    // Media attachments
    media: {
      type: [mediaSchema],
      default: [],
    },

    // Read receipts
    readBy: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],

    // Status flags
    edited: {
      type: Boolean,
      default: false,
    },
    deleted: {
      type: Boolean,
      default: false,
    },

    // Delivery status
    deliveryStatus: {
      type: String,
      enum: ["sent", "delivered", "seen"],
      default: "sent",
    },
  },
  { timestamps: true }
);

/* -------------------- Auto populate on find queries -------------------- */
messageSchema.pre(/^find/, function (next) {
  this.populate("sender", "name avatar")
    .populate({
      path: "replyTo",
      populate: { path: "sender", select: "name avatar" },
    })
    .populate("reactions.user", "name avatar");
  next();
});

/* -------------------- Reaction toggle / replace -------------------- */
messageSchema.methods.toggleReaction = async function (userId, emoji) {
  const existingReactionIndex = this.reactions.findIndex(
    (r) => r.user.toString() === userId.toString()
  );

  if (existingReactionIndex !== -1) {
    if (this.reactions[existingReactionIndex].emoji === emoji) {
      // ✅ Same emoji clicked → remove
      this.reactions.splice(existingReactionIndex, 1);
    } else {
      // ✅ Different emoji → replace
      this.reactions[existingReactionIndex].emoji = emoji;
    }
  } else {
    // ✅ First reaction
    this.reactions.push({ user: userId, emoji });
  }

  await this.save();
  return this;
};

/* -------------------- Mark as delivered -------------------- */
messageSchema.methods.markDelivered = async function () {
  if (this.deliveryStatus === "sent") {
    this.deliveryStatus = "delivered";
    await this.save();
  }
  return this;
};

/* -------------------- Mark as read (seen / blue tick) -------------------- */
messageSchema.methods.markRead = async function (userId) {
  const userIdStr = userId.toString();

  // Add user if not already in readBy
  if (!this.readBy.map((id) => id.toString()).includes(userIdStr)) {
    this.readBy.push(userId);
  }

  // Only mark as seen if all recipients (except sender) have read it
  const chat = await mongoose.model("Chat").findById(this.chat).populate("users");
  const recipients = chat.users
    .map((u) => u._id.toString())
    .filter((id) => id !== this.sender.toString());

  const allSeen = recipients.every((id) =>
    this.readBy.map((r) => r.toString()).includes(id)
  );

  if (allSeen) {
    this.deliveryStatus = "seen"; // ✅ Blue tick only when everyone has read
  } else {
    this.deliveryStatus = "delivered"; // ✅ Double tick if delivered but not all seen
  }

  await this.save();
  return this;
};

const Message = mongoose.model("Message", messageSchema);
export default Message;
