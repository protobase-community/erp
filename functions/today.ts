import { defineFunction } from '@protobase/server'
import { sql } from 'kysely'

// GET /api/functions/today: the database's current date as `YYYY-MM-DD`, which the "Create invoice" dialog starts its
// issue date at, for those who create invoices.
export default defineFunction({ capability: 'invoices.create' }, async (_request, { db }) => {
  const { rows } = await sql<{ date: string }>`select current_date::text as date`.execute(db)
  return Response.json({ date: rows[0]!.date })
})
