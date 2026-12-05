import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import { env } from '../config/env.js';
import { BadRequestError } from '../utils/errors.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const uploadRoot = process.env.VERCEL
  ? path.join(os.tmpdir(), env.UPLOAD_DIR)
  : path.resolve(__dirname, '../../', env.UPLOAD_DIR);

try {
  if (!fs.existsSync(uploadRoot)) {
    fs.mkdirSync(uploadRoot, { recursive: true });
  }
} catch {
  // Serverless environments lazily create tmp subdirs per upload request
}

const ALLOWED_MIME_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadRoot),
  filename: (_req, file, cb) => {
    const ext = ALLOWED_MIME_EXT[file.mimetype] ?? '.jpg';
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

export const imageUpload = multer({
  storage,
  limits: {
    fileSize: env.MAX_UPLOAD_SIZE_MB * 1024 * 1024,
    files: 10,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_EXT[file.mimetype]) {
      cb(new BadRequestError('Only JPEG, PNG, and WebP images are permitted.', 'INVALID_FILE_TYPE'));
      return;
    }
    cb(null, true);
  },
});
