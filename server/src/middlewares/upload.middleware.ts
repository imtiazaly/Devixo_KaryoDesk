import fs from "fs";
import path from "path";
import multer from "multer";
import { ApiError } from "../utils/ApiError.js";

const avatarUploadDir = path.resolve(process.cwd(), "uploads", "avatars");
fs.mkdirSync(avatarUploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, avatarUploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || ".png";
    const safeUserId = req.user?.id || "user";
    cb(null, `${safeUserId}-${Date.now()}${ext}`);
  },
});

const allowedMimeTypes = ["image/jpeg", "image/png", "image/webp"];

export const uploadAvatar = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 }, // 2MB max
  fileFilter: (_req, file, cb) => {
    if (!allowedMimeTypes.includes(file.mimetype)) {
      return cb(
        new ApiError(400, "Only JPG, PNG, and WEBP images are allowed"),
      );
    }
    cb(null, true);
  },
});
