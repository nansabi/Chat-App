const mongoose = require("mongoose");
const User = require("./models/userModel"); // adjust path if needed
require("dotenv").config();

async function checkUsers() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    const users = await User.find({});
    console.log("Users in DB:", users);
    mongoose.disconnect();
  } catch (error) {
    console.error(error);
  }
}

checkUsers();
