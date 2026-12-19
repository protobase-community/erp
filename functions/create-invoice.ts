import { HttpProblem, defineFunction } from '@protobase/server'
import { z } from 'zod'
import { createFromOrder } from './_invoices/from-order'

const Body = z.object({
  order_id: z.uuid(),
  issued_at: z.iso.date(),
  due_at: z.iso.date(),
  vat_rate: z.coerce.number().min(0).max(99.99),
})

// POST /api/functions/create-invoice: the draft invoice of an order the caller may read, for those who create
// invoices, called by the order's "Create invoice" flow, which then opens it. A due date before the issue date is
// refused under its input; an order invoiced already answers 409.
export default defineFunction({ capability: 'invoices.create', body: Body }, async (_request, { body, records, db }) => {
  if (body.due_at < body.issued_at) return Response.json({ errors: { due_at: 'The due date can’t be before the issue date.' } }, { status: 422 })
  await records.get('orders', body.order_id)
  const id = await createFromOrder(db, { orderId: body.order_id, issuedAt: body.issued_at, dueAt: body.due_at, vatRate: body.vat_rate })
  if (!id) throw new HttpProblem(409, 'order-invoiced', 'Conflict', 'This order has an invoice already.')
  return Response.json({ id })
})
