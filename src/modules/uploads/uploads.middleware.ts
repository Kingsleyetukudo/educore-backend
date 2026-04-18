import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import multer from "multer";
import { env } from "../../config/env";

const uploadRoot = path.resolve(process.cwd(), env.UPLOAD_DIR);

if (!existsSync(uploadRoot)) {
  mkdirSync(uploadRoot, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => {
    callback(null, uploadRoot);
  },
  filename: (_req, file, callback) => {
    const safeOriginalName = file.originalname.replace(/[^a-zA-Z0-9.-]/g, "-");
    callback(null, `${Date.now()}-${safeOriginalName}`);
  },
});

export const uploadSingleFile = multer({
  storage,
  limits: {
    fileSize: env.UPLOAD_MAX_FILE_SIZE_BYTES,
  },
}).single("file");
