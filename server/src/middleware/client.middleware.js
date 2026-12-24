import { existsSync } from 'node:fs';
import { join, sep } from 'node:path';
import express from 'express';

/** Serves the built React app, sending index.html for client-side routes. */
export function serveClient(clientDir) {
  if (!existsSync(join(clientDir, 'index.html'))) {
    throw new Error('Client build not found. Run "npm run build" in client/ first.');
  }

  const files = express.static(clientDir, {
    index: false,
    setHeaders(res, path) {
      // Vite puts a content hash in asset names, so those can be cached for good.
      if (path.includes(`${sep}assets${sep}`)) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      } else {
        res.setHeader('Cache-Control', 'no-cache');
      }
    },
  });

  const spaFallback = (req, res, next) => {
    const isPage =
      (req.method === 'GET' || req.method === 'HEAD') &&
      !req.path.startsWith('/assets/') && // a missing asset must be a 404, not HTML
      req.accepts('html');
    if (!isPage) return next();

    res.sendFile('index.html', { root: clientDir, headers: { 'Cache-Control': 'no-cache' } });
  };

  return [files, spaFallback];
}
