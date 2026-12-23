import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const uploadDir = path.join(
  process.env.DATA_DIR || path.resolve(process.cwd(), 'data'),
  'uploads',
);
fs.mkdirSync(uploadDir, { recursive: true });

const EXTENSIONS = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const MAX_BYTES = 4 * 1024 * 1024;
const NAME_PATTERN = /^[a-f0-9-]{36}\.(?:jpg|png|webp)$/;

export function saveImage(dataUrl) {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(
    String(dataUrl ?? ''),
  );
  if (!match) {
    const error = new Error('אפשר להעלות תמונת JPG, PNG או WEBP');
    error.status = 400;
    throw error;
  }

  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > MAX_BYTES) {
    const error = new Error('התמונה גדולה מדי — עד 4MB');
    error.status = 400;
    throw error;
  }

  const name = `${crypto.randomUUID()}.${EXTENSIONS[match[1]]}`;
  fs.writeFileSync(path.join(uploadDir, name), buffer);
  return name;
}

export function imagePath(name) {
  if (!NAME_PATTERN.test(String(name ?? ''))) return null;
  const full = path.join(uploadDir, name);
  return fs.existsSync(full) ? full : null;
}
