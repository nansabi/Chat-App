const multer = require("multer");

// -------------------- Memory Storage --------------------
const storage = multer.memoryStorage(); // store file in memory instead of disk

// -------------------- File Filter --------------------
// Allow images, videos, audio, and documents
const fileFilter = (req, file, cb) => {
  const allowedTypes = /jpeg|jpg|png|gif|mp4|mov|avi|mp3|wav|pdf|doc|docx/;
  const extname = allowedTypes.test(file.originalname.toLowerCase());
  const mimetype = allowedTypes.test(file.mimetype);

  if (mimetype && extname) {
    return cb(null, true);
  } else {
    cb(new Error("Unsupported file type!"));
  }
};

// -------------------- Multer Upload --------------------
const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 20 * 1024 * 1024 }, // 20 MB max file size
});

module.exports = upload;
