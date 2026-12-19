/** @jsxImportSource @protobase/layout */
import { Dialog, Errors, Input, Select, dialog } from '@protobase/layout'

/** What "Create invoice" on an order asks before the create-invoice function writes the draft invoice. */
export const createInvoiceDialog = dialog(
  'create_invoice',
  <Dialog title="Create invoice" description="A draft invoice of this order, issued today, with a copy of its lines.">
    <Input name="vat_rate" label="Tax rate (%)" type="number" required help="The VAT, GST or consumption tax of the customer’s country: 0 where none applies." />
    <Select
      name="payment_days"
      label="Payment terms"
      required
      choices={[
        { id: '14', name: '14 days' },
        { id: '30', name: '30 days' },
        { id: '60', name: '60 days' },
      ]}
    />
    <Errors />
  </Dialog>,
)
