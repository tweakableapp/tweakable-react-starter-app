//==============================================================================
// react-router.config.js - React Router v8 framework config.
//
// SSR is ON: loaders run on the server (this app's own Node backend), so the
// first paint already has its data + language with no client round-trip or
// flash. `appDirectory` stays the default `app/` (where root.tsx, routes.ts and
// the routes/ + components/ live). Keep this file plain: the build reads it,
// and the agent may reshape routing/SSR from here. Everything else is React
// Router v8's default (middleware, split route modules, the request passed
// through as is - see node_modules/react-router/docs).
//==============================================================================

export default {
  ssr: true,
};
