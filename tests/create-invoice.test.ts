import { execFileSync } from 'node:child_process'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { scopedDb } from '@protobase/query'
import { connect } from '../db/connection'
import { createDb } from '../db/kysely'
import { createFromOrder } from '../functions/_invoices/from-order'

// Against the migrated database of DATABASE_URL, whose app tables it replaces with the small seed (`bun run test:db`).
const sql = connect({ max: 1 })
const kysely = createDb(1)
// The database a function gets, here kept to no organization: the invoice tables are the app's own, which it does not scope.
const db = scopedDb(kysely, { tables: [] }, undefined)

// An order with lines and no invoice yet, in organization 1.
const uninvoicedOrder = async () => {
  const [order] = await sql<{ id: string; company_id: string; lines: number; total: string }[]>`
    select o.id, o.company_id, count(l.*)::integer as lines, sum(l.quantity * l.unit_price)::text as total
    from sales.orders o join sales.order_lines l on l.order_id = o.id
    where o.organization_id = 1 and not exists (select from sales.invoices i where i.order_id = o.id)
    group by o.id order by o.created_at desc limit 1`
  return order!
}

beforeAll(() => {
  execFileSync('npx', ['protobase', 'run', 'seed/cli.ts'], { encoding: 'utf8' })
}, 120_000)

afterAll(async () => {
  await sql.end()
  await kysely.destroy()
})

describe('createFromOrder', () => {
  it('writes a draft invoice of the order, with its dates and a copy of its lines and the next number', async () => {
    const order = await uninvoicedOrder()
    const [last] = await sql<{ ordinal: number }[]>`
      select max(substring(number from '-([0-9]+)$')::integer) as ordinal from sales.invoices where organization_id = 1`

    const id = await createFromOrder(db, { orderId: order.id, issuedAt: '2026-12-31', dueAt: '2027-01-30', vatRate: 9 })

    const [invoice] = await sql`
      select number, status, company_id::text, order_id::text, vat_rate::text, subtotal::text,
        issued_at::text, due_at::text
      from sales.invoices where id = ${id!}`
    expect(invoice).toEqual({
      number: `INV-2026-${String(last!.ordinal + 1).padStart(6, '0')}`,
      status: 'draft',
      company_id: String(order.company_id),
      order_id: order.id,
      vat_rate: '9.00',
      subtotal: order.total,
      issued_at: '2026-12-31',
      due_at: '2027-01-30',
    })
    const [lines] = await sql<{ count: number }[]>`select count(*)::integer from sales.invoice_lines where invoice_id = ${id!}`
    expect(lines!.count).toBe(order.lines)
  })

  it('writes nothing for an order that has an invoice already', async () => {
    const order = await uninvoicedOrder()
    await createFromOrder(db, { orderId: order.id, issuedAt: '2026-12-19', dueAt: '2027-01-02', vatRate: 9 })

    expect(await createFromOrder(db, { orderId: order.id, issuedAt: '2026-12-19', dueAt: '2027-01-02', vatRate: 9 })).toBeUndefined()
    const [invoices] = await sql<{ count: number }[]>`select count(*)::integer from sales.invoices where order_id = ${order.id}`
    expect(invoices!.count).toBe(1)
  })
})
