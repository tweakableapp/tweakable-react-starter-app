//==============================================================================
// routes/api.notes.order.tsx - the /api/notes/order RESOURCE route: save the
// left list's order (PUT { ids: [...] }, every note id, top first).
//==============================================================================

import type { Route } from './+types/api.notes.order';
import { ContextServer } from '../database/context';
import { reorderNotes } from '../database/notes/notesService';

export async function action({ request }: Route.ActionArgs) {
  if (request.method !== 'PUT') {
    return Response.json({ message: 'Method not allowed' }, { status: 405 });
  }
  const context = ContextServer.createBasic(new URL(request.url).searchParams.get('lang') ?? 'en');
  try {
    const body = await request.json().catch(() => ({}));
    await reorderNotes(context, body?.ids);
    return Response.json({ ok: true });
  } catch (err) {
    return Response.json(
      { message: err instanceof Error ? err.message : 'Bad request' },
      { status: 400 },
    );
  }
}
