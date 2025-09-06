// userController.js
import asyncHandler from "express-async-handler";
import bcrypt from "bcryptjs";
import User from "../models/userModel.js";
import generateToken from "../utils/generateToken.js";
import fs from "fs";
import path from "path";

// @desc    Register new user
// @route   POST /api/user/register
// @access  Public
const registerUser = asyncHandler(async (req, res) => {
  const { name, email, password, pic } = req.body;

  const userExists = await User.findOne({ email });
  if (userExists) {
    res.status(400);
    throw new Error("User already exists");
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  const user = await User.create({
    name,
    email,
    password: hashedPassword,
    pic: pic || "https://icon-library.com/images/anonymous-avatar-icon/anonymous-avatar-icon-25.jpg",
  });

  if (user) {
    res.status(201).json({
      _id: user._id,
      name: user.name,
      email: user.email,
      pic: user.pic,
      token: generateToken(user._id),
    });
  } else {
    res.status(400);
    throw new Error("Invalid user data");
  }
});

// @desc    Auth user & get token
// @route   POST /api/user/login
// @access  Public
const authUser = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email });
  if (user && (await bcrypt.compare(password, user.password))) {
    res.json({
      _id: user._id,
      name: user.name,
      email: user.email,
      pic: user.pic,
      token: generateToken(user._id),
    });
  } else {
    res.status(401);
    throw new Error("Invalid email or password");
  }
});

// @desc    Get all users except current
// @route   GET /api/user?search=
// @access  Private
const allUsers = asyncHandler(async (req, res) => {
  const keyword = req.query.search
    ? {
        $or: [
          { name: { $regex: req.query.search, $options: "i" } },
          { email: { $regex: req.query.search, $options: "i" } },
        ],
      }
    : {};

  const users = await User.find(keyword).find({
    _id: { $ne: req.user._id },
  });

  res.json(users);
});

// @desc    Update logged-in user profile
// @route   PUT /api/user/profile
// @access  Private
const updateUserProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    res.status(404);
    throw new Error("User not found");
  }

  user.name = req.body.name || user.name;
  user.email = req.body.email || user.email;

  if (req.body.password) {
    user.password = await bcrypt.hash(req.body.password, 10);
  }

  if (req.body.pic) {
    user.pic = req.body.pic;
  }

  const updatedUser = await user.save();

  res.json({
    _id: updatedUser._id,
    name: updatedUser.name,
    email: updatedUser.email,
    pic: updatedUser.pic,
    token: generateToken(updatedUser._id),
  });
});

// @desc    Upload or update user avatar
// @route   POST /api/user/avatar
// @access  Private
const uploadUserAvatar = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    res.status(404);
    throw new Error("User not found");
  }

  if (!req.file) {
    res.status(400);
    throw new Error("No file uploaded");
  }

  // Optional: delete old avatar file if exists locally
  if (user.pic && user.pic.startsWith("/uploads/")) {
    const oldPath = path.join(process.cwd(), user.pic);
    if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
  }

  user.pic = `/uploads/${req.file.filename}`;
  const updatedUser = await user.save();

  res.json({
    _id: updatedUser._id,
    name: updatedUser.name,
    email: updatedUser.email,
    pic: updatedUser.pic,
    token: generateToken(updatedUser._id),
  });
});

// @desc    Delete logged-in user's account
// @route   DELETE /api/user/me
// @access  Private
const deleteMyAccount = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    res.status(404);
    throw new Error("User not found");
  }

  // Optional: delete avatar if exists
  if (user.pic && user.pic.startsWith("/uploads/")) {
    const avatarPath = path.join(process.cwd(), user.pic);
    if (fs.existsSync(avatarPath)) fs.unlinkSync(avatarPath);
  }

  await User.deleteOne({ _id: req.user._id });
  res.json({ message: "Your account has been deleted successfully" });
});

// @desc    Delete any user by ID (Admin or authorized)
// @route   DELETE /api/user/:id
// @access  Private/Admin
const deleteUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) {
    res.status(404);
    throw new Error("User not found");
  }

  if (user.pic && user.pic.startsWith("/uploads/")) {
    const avatarPath = path.join(process.cwd(), user.pic);
    if (fs.existsSync(avatarPath)) fs.unlinkSync(avatarPath);
  }

  await User.deleteOne({ _id: req.params.id });
  res.json({ message: "User deleted successfully" });
});

export {
  registerUser,
  authUser,
  allUsers,
  updateUserProfile,
  uploadUserAvatar,
  deleteMyAccount,
  deleteUser,
};
