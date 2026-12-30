import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { passwordReset, passwordChanged } from './password.js';

// Standalone previews never read .env, connect to MongoDB or create a transport.
const directory = await mkdtemp(join(tmpdir(), 'PublicEye-email-'));
const origin = 'https://publiceye.example.com';
const name = 'Mira Kulkarni';
const previews = {
  'reset-password': passwordReset(origin, name, '0123456789abcdef'.repeat(4)),
  'password-changed': passwordChanged(origin, name, new Date('2026-12-28T10:35:00Z')),
};
for (const [file, { html, text, attachments }] of Object.entries(previews)) {
  const [image] = attachments;
  const preview = html.replace('cid:' + image.cid, 'data:image/png;base64,' + image.content.toString('base64'));
  await writeFile(join(directory, file + '.html'), preview);
  await writeFile(join(directory, file + '.txt'), text);
}
console.log(directory);
