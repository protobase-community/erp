import { l, view } from '@protobase/schema'
import type { invoices } from './data'

// A mail to the invoice's customer, about the invoice by its number.
const sendMail = 'mailto:{{company_email}}?subject=Invoice%20{{number}}'

export const invoicesView = view<typeof invoices>('invoices')
  .title((r) => r.number)
  .names({ singular: 'Invoice', plural: 'Invoices' })
  .nav({ recent: { status: 'status', tones: { draft: 'neutral', sent: 'info', overdue: 'danger' }, filter: 'status != "paid"', orderBy: 'issued_at desc', limit: 3 } })
  .fields((r) => ({
    number: r.number.help('Assigned when the invoice is created.').format('code'),
    company_id: r.company_id.label('Customer').help('The company that receives the invoice.'),
    company_email: r.company_email.label('Customer email'),
    order_id: r.order_id.label('Order').help('The sales order this invoice bills, if any.'),
    status: r.status.help('Sent invoices are emailed to the customer; overdue ones trigger reminders.').format('badge').valueLabels({ draft: 'Draft', sent: 'Sent', paid: 'Paid', overdue: 'Overdue' }),
    issued_at: r.issued_at.label('Issue date').help('The date printed on the invoice.'),
    due_at: r.due_at.label('Due date').help('Usually the issue date plus the payment terms.'),
    vat_rate: r.vat_rate.label('Tax rate').help('The VAT, GST or consumption tax of the customer’s country, added to the subtotal: 0 where none applies.').format('percent'),
    subtotal: r.subtotal.help('In the organization’s currency.').decimals(2),
    vat: r.vat.label('Tax').decimals(2),
    total: r.total.help('Subtotal plus tax.').decimals(2),
  }))
  .list((r) => ({
    columns: [r.number, r.company_id, r.status, r.issued_at, r.due_at, r.total],
    search: [r.number],
  }))
  .filters((r, w) => [w.facets(r.status), w.dateRange(r.issued_at, { presets: ['30d', '90d', 'quarter', 'year'] })])
  .layout((r) => [
    l.section('Billing details', [r.company_id, r.order_id, r.status, r.issued_at, r.due_at], {
      help: 'Who is being billed and when payment is due. Changes are saved when you press Save.',
    }),
    l.section('Totals', [r.vat_rate, r.subtotal, r.vat, r.total], {
      help: 'Calculated from the invoice lines. The tax rate applies to the whole invoice.',
    }),
    l.sidebar([r.status, r.total]),
  ])
  .saveFeedback('button')
  .actions((a) => [
    // One "Send to customer" on every invoice: on a draft a flow that marks it as sent and then opens the mail, on any
    // other a plain mail link, which the overview's "Send reminder" draws too.
    a.flow('send_draft', {
      label: 'Send to customer',
      icon: 'send',
      confirm: 'Email the invoice to the customer and mark it as sent?',
      when: "status = 'draft'",
      steps: [{ call: 'mark-invoice-sent', body: { id: '{{id}}' } }, { go: sendMail }],
    }),
    a.link('send', { label: 'Send to customer', icon: 'send', href: sendMail, when: "status != 'draft'" }),
    a.update('recordPayment', { label: 'Record payment', icon: 'wallet', set: { status: 'paid' } }),
  ])
