//==============================================================================
// routes.ts - the app's route table (React Router v8 config-based routing).
//
// The home page is the one visible route; the /api/* entries are RESOURCE
// routes - routes with no UI, only a `loader`/`action`, that the front-end
// calls over fetch() to talk to the app's own backend. Each maps to a file in
// routes/ that reads/writes the app's node:sqlite database through the shared
// services.
//==============================================================================

import { type RouteConfig, index, route } from '@react-router/dev/routes';

export default [
  index('routes/home.tsx'),
  route('api/notes', 'routes/api.notes.tsx'),
  route('api/notes/stats', 'routes/api.notes.stats.tsx'),
  route('api/notes/order', 'routes/api.notes.order.tsx'),
  route('api/notes/import', 'routes/api.notes.import.tsx'),
  route('api/notes/:id', 'routes/api.notes.$id.tsx'),
  route('api/settings/lang', 'routes/api.settings.lang.tsx'),
  route('api/settings/layout', 'routes/api.settings.layout.tsx'),
  route('api/settings/welcome', 'routes/api.settings.welcome.tsx'),
] satisfies RouteConfig;
