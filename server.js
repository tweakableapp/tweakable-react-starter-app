//==============================================================================
// server.js - the React Router app's OWN full-stack Node server.
//
// This is the app's `server.entry` in its manifest: the core builds the app
// with its declared `build.command` (`npm run build` = `react-router build` ->
// build/client + build/server/index.js), then the app's own Electron main
// process (electron/main.cjs) spawns THIS file on the core's bundled node.
// Written by hand so the app owns its whole server. A small Express app hands
// every request to React Router's request handler (which runs the SSR bundle:
// root.tsx + the matched route's loader/action), and serves the built client
// assets statically.
//
// The contract it satisfies (the same for any server electron/main.cjs spawns):
//   - listen on process.env.PORT at HOST 127.0.0.1 (electron/main.cjs picks the
//     free port), never its own;
//   - read its data dir from TWEAKABLE_APP_DIR (where data.db lives, a folder
//     the core keeps apart from the app folder - app/database/db.ts);
//   - speak the same localhost protocol the renderer expects: serve the SSR
//     page + the /api/* resource routes (loaders/actions);
//   - answer GET / (electron/main.cjs's health check probes it before loading
//     the window).
//
// It runs on the bundled node (Express + React Router's Node handler) -
// node:sqlite backs the app's own database (app/database/**), no external
// services. NOTE the DEV runtime (edit-mode / HMR) is `vite dev` (the
// manifest's dev.command), which electron/main.cjs spawns INSTEAD of this file,
// so this server is the stable/prod runtime only. `npm start` runs it
// standalone for a plain-Node run.
//==============================================================================

import { createRequestHandler } from '@react-router/express';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BUILD_DIR = path.join(__dirname, 'build');
const CLIENT_DIR = path.join(BUILD_DIR, 'client');
const SERVER_BUILD = path.join(BUILD_DIR, 'server', 'index.js');

const HOST = process.env.HOST || '127.0.0.1';
/**
 * The core provides PORT; fall back to 5173 for a bare `npm start` during
 * development.
 */
const PORT = Number(process.env.PORT) || 5173;

// Fail early with a clear message if the client/server build is missing (e.g.
// `npm start` before `npm run build`). The core always builds first, so this
// only bites a manual standalone run.
if (!fs.existsSync(SERVER_BUILD)) {
  console.error('[app] build missing - run `npm run build` (or let the core build the app).');
  process.exit(1);
}

const app = express();

// Disable the framework fingerprint header.
app.disable('x-powered-by');

/**
 * Content-Security-Policy - set here, in the PRODUCTION server, rather than as
 * a <meta> in the document. This file is the stable/prod runtime ONLY
 * (edit-mode runs through `vite dev`, never server.js), so setting the header
 * here is a clean, genuinely prod-only CSP - Vite's HMR/websocket client would
 * otherwise trip over it in dev. A response header is also enforced more
 * reliably by Electron/Chromium than an equivalent meta tag, and it sidesteps a
 * React Router gotcha: an `import.meta.env.PROD` gate in root.tsx's Layout gets
 * dead-code-eliminated out of the SSR bundle, so such a meta never ships.
 *
 * Everything the app needs is same-origin (its own server on this loopback
 * port). Two relaxations vs a strict nonce CSP, each kept the ONLY token of its
 * directive (a nonce/hash would make CSP ignore 'unsafe-inline' and break
 * things again):
 *   - script-src 'unsafe-inline': React Router injects INLINE hydration scripts
 *     (the SSR data + module preloads) that vary per render, so a static hash
 *     can't cover them and this app uses no nonce. Local same-origin Electron
 *     app, low risk; a per-render nonce (<Scripts nonce>) would let this token
 *     go.
 *   - style-src 'unsafe-inline': React applies the persisted pane sizes as
 *     dynamic inline style attributes (style={{ width }}), which CSP hashes
 *     never cover.
 */
const CSP =
  "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; " +
  "img-src 'self' data:; connect-src 'self'; base-uri 'self'";
app.use((_req, res, next) => {
  res.setHeader('Content-Security-Policy', CSP);
  next();
});

// Serve the built client assets. Everything under build/client/assets is
// content-hashed by Vite, so it is safe to cache forever (immutable); the rest
// of the client dir gets a short cache.
app.use(
  '/assets',
  express.static(path.join(CLIENT_DIR, 'assets'), { immutable: true, maxAge: '1y' }),
);
app.use(express.static(CLIENT_DIR, { maxAge: '1h' }));

// Hand every remaining request to React Router. Its SSR bundle runs root.tsx +
// the matched route's loader/action (including the /api/* resource routes).
// Importing the built module by file URL keeps it valid on Windows paths too.
app.use(
  createRequestHandler({
    build: () => import(pathToFileURL(SERVER_BUILD).href),
    mode: process.env.NODE_ENV || 'production',
  }),
);

app.listen(PORT, HOST, () => {
  // electron/main.cjs prints the canonical "[app] backend listening ..." marker
  // after its health check; this line is for a standalone `npm start`.
  console.log(`[app] server listening on http://${HOST}:${PORT}`);
});
