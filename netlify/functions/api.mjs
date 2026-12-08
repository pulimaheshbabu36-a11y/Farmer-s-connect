import serverless from 'serverless-http';
import { createPublicApp } from '../../server/public-app.js';

const app = createPublicApp({ isServerless: true });

const slHandler = serverless(app, {
  binary: ['image/*', 'application/octet-stream'],
  request(request) {
    // Normalize pathname while preserving query string so Express /api/* routes always match
    const fullUrl = request.url || '/';
    const qIdx = fullUrl.indexOf('?');
    const pathname = qIdx >= 0 ? fullUrl.slice(0, qIdx) : fullUrl;
    const search = qIdx >= 0 ? fullUrl.slice(qIdx) : '';

    if (pathname.startsWith('/.netlify/functions/api')) {
      const rest = pathname.slice('/.netlify/functions/api'.length);
      const norm = rest.startsWith('/') ? rest : `/${rest}`;
      request.url = `/api${norm === '/' ? '' : norm}${search}`;
    } else if (!pathname.startsWith('/api')) {
      const norm = pathname.startsWith('/') ? pathname : `/${pathname}`;
      request.url = `/api${norm === '/' ? '' : norm}${search}`;
    }
  },
});

export const handler = async (event, context) => {
  return slHandler(event, context);
};
