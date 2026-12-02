# Print Order System — Product Requirements Document

## 1. Purpose
A web-based print shop system where customers upload documents and submit print orders. The Owner reviews each order, adjusts print settings if needed, selects a printer, and sends the job to print.

## 2. Users
- **Customer:** uploads a document, selects print preferences, submits an order, and checks its status.
- **Owner:** reviews orders, adjusts settings, selects a printer, manages printing, and views order history.

## 3. Main workflow
1. Customer selects and uploads a supported document.
2. System validates file type and size, completes upload, and creates an order.
3. System generates a preview and page count where supported.
4. Customer chooses initial print preferences and sees an estimated price.
5. Owner opens the order, reviews the preview, and may correct settings.
6. Owner selects a printer and confirms printing.
7. Local Print Service sends the job through the computer's print system/driver.
8. System records the result and updates order status.
9. Temporary document files are deleted according to the retention policy.

## 4. Functional requirements
### Customer
- Upload supported files; incomplete uploads must not create print-ready orders.
- Receive clear validation and retry messages.
- View an order ID and tracking secret after submission.
- Check status using secure tracking access.
- Cancel while the order is still cancellable.
- Submit multiple separate orders; each has its own ID.

### Owner
- Authenticate before accessing the dashboard.
- View and filter orders by status.
- Review document preview, page count, selected pages, paper size, color mode, copies, and simplex/duplex setting.
- Edit settings before printing and see the recalculated price.
- Select an installed printer and confirm before sending a job.
- Pause, cancel, or retry jobs when supported by the print service.
- See printer/service status and clear error or unknown-state messages.

### System
- Validate uploads and calculate page counts/prices server-side.
- Prevent duplicate submission and duplicate concurrent print attempts.
- Store order metadata separately from temporary document files.
- Maintain status transitions and an audit trail.
- Apply file expiry and cleanup retries.
- Keep customer documents private and restrict access to authorized users.

## 5. Initial print options
- Page selection: All, Odd, Even, Custom range.
- Color mode: Black & White or Color.
- Copies: positive integer.
- Sides: one-sided or duplex when supported.
- Paper size: common supported sizes; available choices depend on the selected printer.
- Initial rates discussed: B&W ৳5/page and Color ৳10/page. Confirm whether duplex is charged per printed page or per physical sheet before implementation.

## 6. Non-functional requirements
- Secure authentication and private document access.
- Clear feedback for upload, queue, print, and failure states.
- Resilient order metadata and persistent temporary storage.
- File size, upload rate, and concurrency limits.
- Logging for operational errors without logging document contents.
- Responsive customer and Owner interfaces.

## 7. Important constraints
- A browser alone cannot reliably control installed printers or report every hardware status.
- Printing requires the Owner computer and Local Print Service to be running.
- Printer status detail depends on the printer model, driver, and operating system.
- If a printer does not report a condition such as ink/toner level, show `Unknown` and request manual confirmation rather than falsely showing `Ready`.

## 8. Decisions still to confirm
- Maximum file size, page limit, and active-order limit.
- Supported file formats and DOC/DOCX conversion method.
- Duplex pricing basis.
- Payment timing and refund/credit policy for failed or partial jobs.
- File retention duration for failed orders.
- Exact printer models and Windows print integration approach.
