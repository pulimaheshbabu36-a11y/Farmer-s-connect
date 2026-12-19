import { createPublicApp } from '../server/public-app.js';

const app = createPublicApp({ isServerless: true });

export default function handler(req, res) {
  if (req.url && !req.url.startsWith('/api')) {
    req.url = `/api${req.url.startsWith('/') ? '' : '/'}${req.url}`;
  }
  if (req.body !== undefined && !req._body) {
    req._body = true;
  }
  return app(req, res);
}
