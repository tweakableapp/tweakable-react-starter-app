//==============================================================================
// routes/api.settings.lang.tsx - the /api/settings/lang RESOURCE route (get +
// set the app language).
//
// The app's OWN interface language, persisted in its database. AppSettings PUTs
// here when the user switches language. GET returns the saved value.
//==============================================================================

import type { Route } from './+types/api.settings.lang';
import { ContextServer } from '../database/context';
import { getLang, saveLang } from '../database/settings/settingsService';

export async function loader() {
  return Response.json({ lang: await getLang(ContextServer.createBasic()) });
}

export async function action({ request }: Route.ActionArgs) {
  if (request.method !== 'PUT') {
    return Response.json({ message: 'Method not allowed' }, { status: 405 });
  }
  try {
    const body = await request.json().catch(() => ({}));
    const lang = await saveLang(ContextServer.createBasic(), body?.lang);
    return Response.json({ lang });
  } catch (err) {
    return Response.json(
      { message: err instanceof Error ? err.message : 'Bad request' },
      { status: 400 },
    );
  }
}
