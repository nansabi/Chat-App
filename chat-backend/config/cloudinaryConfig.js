import cloudinary from "cloudinary";
import dotenv from "dotenv";

dotenv.config();

console.log("Cloudinary name:", process.env.CLOUDINARY_CLOUD_NAME); // debug

cloudinary.v2.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

export default cloudinary.v2; // export v2 directly
