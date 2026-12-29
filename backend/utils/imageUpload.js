import multer from 'multer';
import sharp from 'sharp';
import { invalid } from './validation.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 10, fieldSize: 16000, parts: 12 },
});

export async function encodePhoto(file) {
  const types = { jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif' };
  try {
    const image = sharp(file.buffer, { limitInputPixels: 40000000, failOn: 'warning' });
    const { format, pages } = await image.metadata();
    if (types[format] === file.mimetype && !(pages > 1)) {
      const encoded = await image.rotate().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 85 }).toBuffer();
      if (encoded.length <= 3 * 1024 * 1024) return encoded;
    }
  } catch {
    // Decode errors may contain file details. Return a uniform validation message.
  }
  invalid('Choose a valid still JPEG, PNG, WebP or GIF image up to 40 megapixels.');
}

export default upload;
