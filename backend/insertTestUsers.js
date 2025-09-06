// backend/insertTestUsers.js
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
require("dotenv").config();

const User = require("./models/userModel"); // adjust path if needed

async function insertUsers() {
  await mongoose.connect(process.env.MONGO_URI);

  const users = [
    {
      name: "Test One",
      email: "test1@example.com",
      password: await bcrypt.hash("123456", 10),
      pic: "https://icon-library.com/images/anonymous-avatar-icon/anonymous-avatar-icon-25.jpg"
    },
    {
      name: "Test Two",
      email: "test2@example.com",
      password: await bcrypt.hash("password", 10),
      pic: "https://icon-library.com/images/anonymous-avatar-icon/anonymous-avatar-icon-25.jpg"
    }
  ];

  await User.insertMany(users);
  console.log("Test users inserted");
  mongoose.disconnect();
}

insertUsers();
