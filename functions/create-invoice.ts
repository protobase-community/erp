import { HttpProblem, defineFunction } from '@protobase/server'
import { z } from 'zod'
import { createFromOrder } from './_invoices/from-order'

const Body = z.object({
  order_id: z.uuid(),
  vat_rate: z.coerce.number().min(0).max(99.99),
  payment_days: z.coerce.number().int().min(1).max(365),
})

// POST /api/functions/create-invoice: the draft invoice of an order the caller may read, for those who create
// invoices, called by the order's "Create invoice" flow, which then opens it. An order invoiced already answers 409.
export default defineFunction({ capability: 'invoices.create', body: Body }, async (_request, { body, records, db }) => {
  await records.get('orders', body.order_id)
  const id = await createFromOrder(db, { orderId: body.order_id, vatRate: body.vat_rate, paymentDays: body.payment_days })
  if (!id) throw new HttpProblem(409, 'order-invoiced', 'Conflict', 'This order has an invoice already.')
  return Response.json({ id })
})
