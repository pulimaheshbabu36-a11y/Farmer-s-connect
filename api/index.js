import { createPublicApp } from '../server/public-app.js';

const app = createPublicApp({ isServerless: true });

export default function handler(req, res) {
  try {
    const parsed = new URL(req.url || '/', 'http://localhost');
    const fcPath = parsed.searchParams.get('__fc_path');
    if (fcPath !== null) {
      parsed.searchParams.delete('__fc_path');
      const qs = parsed.searchParams.toString();
      const cleanSub = fcPath.replace(/^\/+/, '');
      req.url = `/api${cleanSub ? `/${cleanSub}` : ''}${qs ? `?${qs}` : ''}`;
    } else if (req.url && !req.url.startsWith('/api')) {
      req.url = `/api${req.url.startsWith('/') ? '' : '/'}${req.url}`;
    }
  } catch {
    // keep req.url as-is on URL parse fallback
  }

  if (req.body !== undefined && !req._body) {
    req._body = true;
  }
  return app(req, res);
}
