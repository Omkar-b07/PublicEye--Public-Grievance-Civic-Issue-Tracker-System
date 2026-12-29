import multer from 'multer';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { invalid } from './validation.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 10, fieldSize: 16000, parts: 12 },
});

export async function saveImage(file, directory) {
  if (!file) return null;
  const bytes = file.buffer;
  const starts = signature => bytes.subarray(0, signature.length).equals(signature);
  const formats = [
    ['jpeg', 'jpg', starts(Buffer.from('ffd8ff', 'hex'))],
    ['png', 'png', starts(Buffer.from('89504e470d0a1a0a', 'hex'))],
    ['gif', 'gif', starts(Buffer.from('GIF87a')) || starts(Buffer.from('GIF89a'))],
    ['webp', 'webp', starts(Buffer.from('RIFF')) && bytes.toString('ascii', 8, 12) === 'WEBP'],
  ];
  const format = formats.find(([mime, , matches]) => matches && file.mimetype === 'image/' + mime);
  if (!format) invalid('Choose a valid JPEG, PNG, GIF or WebP image.');
  const filename = `${randomUUID()}.${format[1]}`;
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, filename), bytes, { flag: 'wx' });
  return '/static/uploads/' + filename;
}

export default upload;
