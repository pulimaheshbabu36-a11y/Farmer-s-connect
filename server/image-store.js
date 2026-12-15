import { dbGet, dbInsert } from './db.js';

export async function saveImageFromDataUrl({ filename, dataUrl }) {
  if (!dataUrl || typeof dataUrl !== 'string') {
    const err = new Error('Image data is required.');
    err.status = 400;
    throw err;
  }
  const match = dataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,(.+)$/i);
  if (!match) {
    const err = new Error('Only PNG, JPG, or WEBP images are supported.');
    err.status = 400;
    throw err;
  }
  const mimeType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  const base64Data = match[2];
  const buffer = Buffer.from(base64Data, 'base64');
  if (buffer.length > 4 * 1024 * 1024) {
    const err = new Error('Image size must be under 4 MB.');
    err.status = 400;
    throw err;
  }
  const photoId = await dbInsert(
    `INSERT INTO shop_photos (mime_type, data_base64, created_at) VALUES (?, ?, ?) RETURNING id`,
    [mimeType, base64Data, new Date().toISOString()]
  );
  return { url: `/api/photos/${photoId}`, originalName: filename || `photo-${photoId}` };
}

export async function serveStoredPhoto(req, res) {
  const row = await dbGet(`SELECT mime_type, data_base64 FROM shop_photos WHERE id = ?`, [Number(req.params.id)]);
  if (!row) return res.status(404).json({ error: 'Photo not found.' });
  const buf = Buffer.from(row.data_base64, 'base64');
  res.setHeader('Content-Type', row.mime_type);
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.send(buf);
}
