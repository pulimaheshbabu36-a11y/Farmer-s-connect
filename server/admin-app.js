import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAdminRouter } from './admin-routes.js';
import { serveStoredPhoto } from './image-store.js';

const currentDir = import.meta?.url ? path.dirname(fileURLToPath(import.meta.url)) : path.join(process.cwd(), 'server');
const rootDir = path.resolve(currentDir, '..');

export function createAdminApp() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));
  app.use('/images', express.static(path.join(rootDir, 'public', 'images')));
  app.use('/uploads', express.static(path.join(rootDir, 'public', 'uploads')));

  app.get('/api/photos/:id', (req, res, next) =>
    Promise.resolve(serveStoredPhoto(req, res)).catch(next)
  );
  app.use('/admin-api', createAdminRouter());

  app.get(/.*/, (_req, res) => {
    res.sendFile(path.join(currentDir, 'admin-console.html'));
  });

  return app;
}
