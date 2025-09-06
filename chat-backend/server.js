// server.js
import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import http from "http";
import { Server } from "socket.io";

import connectDB from "./config/db.js";
import { notFound, errorHandler } from "./middleware/errorMiddleware.js";

import userRoutes from "./routes/userRoutes.js";
import chatRoutes from "./routes/chatRoutes.js";
import messageRoutes from "./routes/messageRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";

import Message from "./models/messageModel.js";

dotenv.config();
connectDB();

const app = express();
app.use(cors());
app.use(express.json());

// -------------------- API Routes --------------------
app.get("/", (req, res) => res.send("API is running..."));
app.use("/api/user", userRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/message", messageRoutes); // reactions handled here
app.use("/api/notification", notificationRoutes);

// -------------------- Error Middleware --------------------
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 8000;
const server = http.createServer(app);

// -------------------- Socket.io Setup --------------------
const io = new Server(server, {
  pingTimeout: 60000,
  cors: { origin: "http://localhost:3000" },
});
app.set("io", io);

io.on("connection", (socket) => {
  console.log("⚡ New client connected:", socket.id);

  // -------------------- USER SETUP --------------------
  socket.on("setup", (userData) => {
    if (!userData?._id) return;
    socket.join(userData._id); // private room for this user
    socket.emit("connected");
  });

  // -------------------- CHAT ROOMS --------------------
  socket.on("join chat", (roomId) => {
    if (!roomId) return;
    socket.join(roomId);
  });

  // -------------------- NEW MESSAGE --------------------
  socket.on("new message", async (msg) => {
    try {
      if (!msg?.chat?._id || !msg.sender?._id) return;

      // Save message
      const message = await Message.create({
        chat: msg.chat._id,
        sender: msg.sender._id,
        content: msg.content,
        media: msg.media || [],
        deliveryStatus: "sent",
        forwarded: msg.forwarded || false,
        replyTo: msg.replyTo || null,
      });

      // Populate sender + chat + users
      const populatedMsg = await message.populate([
        { path: "sender", select: "name pic email" },
        { path: "chat", populate: { path: "users", select: "name pic email" } },
        { path: "replyTo", populate: { path: "sender", select: "name pic" } },
      ]);

      const receiverIds = populatedMsg.chat.isGroupChat
        ? populatedMsg.chat.users
            .filter((u) => u._id.toString() !== msg.sender._id.toString())
            .map((u) => u._id)
        : populatedMsg.chat.users.filter(
            (u) => u._id.toString() !== msg.sender._id.toString()
          );

      // ✅ Emit only to receivers, not back to sender
      receiverIds.forEach((id) => {
        io.to(id.toString()).emit("message received", {
          ...populatedMsg.toObject(),
          deliveryStatus: "delivered",
        });
      });
    } catch (err) {
      console.error("❌ new message error:", err);
    }
  });

  // -------------------- MARK CHAT AS SEEN --------------------
  socket.on("chat seen", async ({ chatId, userId }) => {
    try {
      await Message.updateMany(
        { chat: chatId, sender: { $ne: userId }, deliveryStatus: { $ne: "seen" } },
        { $set: { deliveryStatus: "seen" } }
      );
      io.to(chatId).emit("chat seen update", { chatId, userId });
    } catch (err) {
      console.error("❌ chat seen error:", err);
    }
  });

  // -------------------- VIDEO CALL SIGNALING --------------------
  socket.on("call-user", ({ calleeId, offer, callerInfo }) => {
    io.to(calleeId).emit("incoming-call", {
      offer,
      callerInfo,
      callerId: socket.id,
    });
  });

  socket.on("accept-call", ({ callerId, answer }) => {
    io.to(callerId).emit("call-accepted", { answer });
  });

  socket.on("decline-call", ({ callerId }) => {
    io.to(callerId).emit("call-declined");
  });

  socket.on("ice-candidate", ({ targetId, candidate }) => {
    io.to(targetId).emit("ice-candidate", candidate);
  });

  // -------------------- DISCONNECT --------------------
  socket.on("disconnect", () => {
    console.log("❌ Client disconnected:", socket.id);
  });
});

server.listen(PORT, () =>
  console.log(`🚀 Server running on http://localhost:${PORT}`)
);
