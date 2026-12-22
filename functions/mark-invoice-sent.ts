import { defineFunction } from '@protobase/server'
import { z } from 'zod'

const Body = z.object({ id: z.coerce.string() })

// POST /api/functions/mark-invoice-sent: marks a draft invoice the caller may update as sent, and leaves any other as
// it is, called by the draft's "Send to customer" flow before it opens the mail. It writes through `records`, so the
// write hook schedules the invoice's overdue check.
export default defineFunction({ capability: 'invoices.update', body: Body }, async (_request, { body, records }) => {
  const { record, etag } = await records.get('invoices', body.id)
  if (record.status !== 'draft') return Response.json({ status: record.status })
  await records.update('invoices', body.id, { status: 'sent' }, { etag })
  return Response.json({ status: 'sent' })
})
