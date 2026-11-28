//==============================================================================
// routes/api.notes.stats.tsx - the /api/notes/stats RESOURCE route: the
// overview numbers (total, notes created in the last 7 days, notes per color),
// computed by the database. HomePage re-fetches it after a change that moves
// them (a note added, removed or recolored).
//==============================================================================

import type { Route } from './+types/api.notes.stats';
import { ContextServer } from '../database/context';
import { getStats } from '../database/notes/notesService';

export async function loader({ request }: Route.LoaderArgs) {
  const lang = new URL(request.url).searchParams.get('lang') ?? 'en';
  return Response.json(await getStats(ContextServer.createBasic(lang)));
}
