// userRoutes.js
import express from "express";
import {
  registerUser,
  authUser,
  allUsers,
  updateUserProfile,
  uploadUserAvatar,
  deleteUser,
} from "../controllers/userController.js";
import { protect } from "../middleware/authMiddleware.js";
import multer from "multer";
import path from "path";
import fs from "fs";

const router = express.Router();

// Ensure uploads folder exists at root of your project
const uploadDir = path.join(process.cwd(), "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Multer storage config for saving uploaded files
const storage = multer.diskStorage({
  destination(req, file, cb) {
    cb(null, uploadDir);
  },
  filename(req, file, cb) {
    // Sanitize filename and add a unique suffix to avoid collisions
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname).toLowerCase();
    const baseName = path
      .basename(file.originalname, ext)
      .replace(/\s+/g, "_");
    cb(null, `${baseName}-${uniqueSuffix}${ext}`);
  },
});

// File filter: only accept image files (jpeg, jpg, png, gif)
const fileFilter = (req, file, cb) => {
  const allowedTypes = /jpeg|jpg|png|gif/;
  const extname = allowedTypes.test(
    path.extname(file.originalname).toLowerCase()
  );
  const mimetype = allowedTypes.test(file.mimetype);

  if (mimetype && extname) {
    cb(null, true);
  } else {
    cb(new Error("Only image files are allowed!"));
  }
};

// Create multer upload instance with storage, file filter, and 2MB limit
const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 2 * 1024 * 1024 }, // 2MB max
});

// Routes
router.post("/register", registerUser); // Register new user
router.post("/login", authUser); // Login user
router.get("/", protect, allUsers); // Get all users (except current)
router.put("/profile", protect, updateUserProfile); // Update user profile
router.post("/avatar", protect, upload.single("avatar"), uploadUserAvatar); // Upload/change avatar
router.delete("/:userId", protect, deleteUser); // Delete user by ID

// Test route
router.get("/test", (req, res) => {
  res.json({ message: "User route works" });
});

export default router;
