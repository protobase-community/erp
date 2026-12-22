/** @jsxImportSource @protobase/layout */
import { Dialog, Errors, FunctionData, Input, dialog } from '@protobase/layout'

/** What "Create invoice" on an order asks before the create-invoice function writes the draft invoice. */
export const createInvoiceDialog = dialog(
  'create_invoice',
  <Dialog title="Create invoice" description="A draft invoice of this order, with a copy of its lines.">
    <FunctionData name="today" function="today">
      <Input name="issued_at" label="Issue date" type="date" required defaultValue="{{date}}" help="The date printed on the invoice." />
      <Input name="due_at" label="Due date" type="date" required help="Usually the issue date plus the payment terms." />
      <Input name="vat_rate" label="Tax rate (%)" type="number" required help="The VAT, GST or consumption tax of the customer’s country: 0 where none applies." />
      <Errors />
    </FunctionData>
  </Dialog>,
)
