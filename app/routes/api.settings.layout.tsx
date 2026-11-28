//==============================================================================
// routes/api.settings.layout.tsx - the /api/settings/layout RESOURCE route
// (get + set the UI layout).
//
// The persisted pane sizes + board zoom, stored as a JSON blob in the app's
// database. HomePage PUTs here (debounced) whenever a size/zoom changes; the
// home route's loader reads it back on the next load so the layout survives
// launches.
//==============================================================================

import type { Route } from './+types/api.settings.layout';
import { ContextServer } from '../database/context';
import { getLayout, saveLayout } from '../database/settings/settingsService';

const contextFrom = (request: Request) =>
  ContextServer.createBasic(new URL(request.url).searchParams.get('lang') ?? 'en');

export async function loader({ request }: Route.LoaderArgs) {
  return Response.json(await getLayout(contextFrom(request)));
}

export async function action({ request }: Route.ActionArgs) {
  if (request.method !== 'PUT') {
    return Response.json({ message: 'Method not allowed' }, { status: 405 });
  }
  const context = contextFrom(request);
  try {
    const body = await request.json().catch(() => ({}));
    await saveLayout(context, body);
    return Response.json({ ok: true });
  } catch (err) {
    return Response.json(
      { message: err instanceof Error ? err.message : 'Bad request' },
      { status: 400 },
    );
  }
}
