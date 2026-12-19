import type { FunctionContext } from '@protobase/server'
import { sql } from 'kysely'

type Db = FunctionContext['db']

/** What a new invoice of an order needs beyond the order itself: its dates, as `YYYY-MM-DD`, and its tax rate. */
export type InvoiceTerms = { orderId: string; issuedAt: string; dueAt: string; vatRate: number }

// A raw statement as a batch takes it: built against `db` when the batch compiles it.
const statement = (db: Db, query: ReturnType<typeof sql>) => ({ compile: () => query.compile(db) })

/**
 * The draft invoice of an order, with a copy of the order's lines, as two statements of one transaction: the first
 * waits for any other invoice of the order's organization to commit, so two never take the same number; the second
 * writes the invoice and its lines, unless the order has an invoice already. The number continues the organization's
 * last one, `INV-<year of issue>-<six digits>`. Its one row is the new invoice's id, or none when the order was invoiced
 * already or does not exist.
 */
export const createFromOrder = async (db: Db, { orderId, issuedAt, dueAt, vatRate }: InvoiceTerms) => {
  const [, created] = await db.transaction([
    statement(db, sql`select pg_advisory_xact_lock(hashtext('sales.invoices'), o.organization_id) from sales.orders o where o.id = ${orderId}`),
    statement(db, sql`
      with source as (
        select o.id, o.organization_id, o.company_id from sales.orders o
        where o.id = ${orderId} and not exists (select from sales.invoices i where i.order_id = o.id)
      ), last as (
        select coalesce(max(substring(i.number from '^INV-[0-9]{4}-([0-9]+)$')::integer), 0) as ordinal
        from sales.invoices i where i.organization_id = (select organization_id from source)
      ), invoice as (
        insert into sales.invoices (organization_id, number, order_id, company_id, status, issued_at, due_at, vat_rate)
        select s.organization_id, 'INV-' || to_char(${issuedAt}::date, 'YYYY') || '-' || lpad((last.ordinal + 1)::text, 6, '0'),
          s.id, s.company_id, 'draft', ${issuedAt}::date, ${dueAt}::date, ${vatRate}
        from source s, last
        returning id, organization_id
      ), lines as (
        insert into sales.invoice_lines (invoice_id, organization_id, position, product_id, description, quantity, unit_price)
        select invoice.id, invoice.organization_id, l.line_no, l.product_id, l.description, l.quantity, l.unit_price
        from invoice join sales.order_lines l on l.order_id = ${orderId}
      )
      select id::text from invoice`),
  ])
  return (created.rows[0] as { id: string } | undefined)?.id
}
