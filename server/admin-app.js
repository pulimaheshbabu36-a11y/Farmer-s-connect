import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAdminRouter } from './admin-routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

export function createAdminApp() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));
  app.use('/images', express.static(path.join(rootDir, 'public', 'images')));
  app.use('/uploads', express.static(path.join(rootDir, 'public', 'uploads')));

  app.use('/admin-api', createAdminRouter());

  app.get(/.*/, (_req, res) => {
    res.sendFile(path.join(__dirname, 'admin-console.html'));
  });

  return app;
}
