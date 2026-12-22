import { dbGet, dbInsert } from './db.js';

const MAX_BYTES = 3 * 1024 * 1024; // keeps base64 JSON safely under Vercel 4.5 MB body limit

export async function saveMediaFromDataUrl({ filename, dataUrl, allowVideo = false }) {
  if (!dataUrl || typeof dataUrl !== 'string') {
    const err = new Error('Media data is required.');
    err.status = 400;
    throw err;
  }
  const imgMatch = dataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,(.+)$/i);
  const vidMatch = allowVideo
    ? dataUrl.match(/^data:(video\/(?:mp4|webm|quicktime));base64,(.+)$/i)
    : null;
  const match = imgMatch || vidMatch;

  if (!match) {
    const err = new Error(
      allowVideo
        ? 'Supported formats: PNG, JPG, WEBP images or MP4, WEBM, MOV sample videos.'
        : 'Only PNG, JPG, or WEBP images are supported.'
    );
    err.status = 400;
    throw err;
  }

  let mimeType = match[1].toLowerCase();
  if (mimeType === 'image/jpg') mimeType = 'image/jpeg';
  if (mimeType === 'video/quicktime') mimeType = 'video/mp4';

  const base64Data = match[2];
  const buffer = Buffer.from(base64Data, 'base64');
  if (buffer.length > MAX_BYTES) {
    const err = new Error(
      mimeType.startsWith('video/')
        ? 'Sample video clip must be under 3 MB (or paste an external video link).'
        : 'Image size must be under 3 MB.'
    );
    err.status = 400;
    throw err;
  }

  const photoId = await dbInsert(
    `INSERT INTO shop_photos (mime_type, data_base64, created_at) VALUES (?, ?, ?) RETURNING id`,
    [mimeType, base64Data, new Date().toISOString()]
  );
  return {
    url: `/api/photos/${photoId}`,
    mimeType,
    mediaType: mimeType.startsWith('video/') ? 'video' : 'image',
    originalName: filename || `media-${photoId}`,
  };
}

export async function saveImageFromDataUrl({ filename, dataUrl }) {
  return saveMediaFromDataUrl({ filename, dataUrl, allowVideo: false });
}

export async function serveStoredPhoto(req, res) {
  const row = await dbGet(`SELECT mime_type, data_base64 FROM shop_photos WHERE id = ?`, [Number(req.params.id)]);
  if (!row) return res.status(404).json({ error: 'Media not found.' });
  const buf = Buffer.from(row.data_base64, 'base64');

  res.setHeader('Content-Type', row.mime_type);
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');

  const range = req.headers.range;
  if (range && row.mime_type.startsWith('video/')) {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : buf.length - 1;
    if (Number.isFinite(start) && start < buf.length) {
      const safeEnd = Math.min(end, buf.length - 1);
      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${safeEnd}/${buf.length}`);
      res.setHeader('Content-Length', safeEnd - start + 1);
      return res.send(buf.subarray(start, safeEnd + 1));
    }
  }

  res.setHeader('Content-Length', buf.length);
  res.send(buf);
}
