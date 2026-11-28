//==============================================================================
// routes/api.notes.$id.tsx - the /api/notes/:id RESOURCE route: update (PATCH,
// only the fields sent) or delete one note. The `:id` segment arrives as
// params.id; React Router routes every non-GET method to `action`.
//==============================================================================

import type { Route } from './+types/api.notes.$id';
import { ContextServer } from '../database/context';
import { removeNote, updateNote } from '../database/notes/notesService';

const contextFrom = (request: Request) =>
  ContextServer.createBasic(new URL(request.url).searchParams.get('lang') ?? 'en');

export async function action({ request, params }: Route.ActionArgs) {
  const context = contextFrom(request);
  try {
    if (request.method === 'PATCH') {
      const body = await request.json().catch(() => ({}));
      return Response.json(await updateNote(context, params.id, body));
    }
    if (request.method === 'DELETE') {
      await removeNote(context, params.id);
      return Response.json({ ok: true });
    }
    return Response.json({ message: 'Method not allowed' }, { status: 405 });
  } catch (err) {
    return Response.json(
      { message: err instanceof Error ? err.message : 'Bad request' },
      { status: 400 },
    );
  }
}
