//==============================================================================
// routes/api.settings.welcome.tsx - the /api/settings/welcome RESOURCE route:
// remember that the first-launch welcome dialog was dismissed. The home route's
// loader reads the flag; the dialog PUTs here when the user closes it, so it is
// shown only once.
//==============================================================================

import type { Route } from './+types/api.settings.welcome';
import { ContextServer } from '../database/context';
import { markWelcomeSeen } from '../database/settings/settingsService';

export async function action({ request }: Route.ActionArgs) {
  if (request.method !== 'PUT') {
    return Response.json({ message: 'Method not allowed' }, { status: 405 });
  }
  await markWelcomeSeen(ContextServer.createBasic());
  return Response.json({ ok: true });
}
