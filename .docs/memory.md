
# Project Memory / Decisions

This file records confirmed project decisions, discussed options, technical constraints and unresolved questions.

Treat unresolved items as open questions, not settled requirements.

Update this file whenever an important project decision is confirmed or changed.

---

## 1. Confirmed Direction

- Project: Printora, a web-based print order management system.
- Customers upload documents through a public customer-facing link.
- Customer phone number is not required.
- Customers can submit multiple separate orders.
- Each order has a unique Order ID.
- Customers can check order status using an Order ID and a tracking mechanism.
- Owner has a web-based dashboard.
- Owner reviews customer orders before printing.
- Owner may adjust print settings before confirming a print job.
- Owner selects from multiple installed printers.
- A separate Local Print Service on the Owner's computer is the practical bridge between the web application and the operating system's print system/driver.
- Documents are temporary; order history stores metadata rather than permanent document contents.
- Customer can cancel an order before printing starts.
- System requires order history and duplicate-print prevention.
- Printer status must never be falsely reported as Ready when unavailable.
- Use Unknown and request manual confirmation when reliable printer status is unavailable.

---

## 2. Technology Direction

### Confirmed Stack

- Backend: Node.js.
- Backend framework: Express.js.
- Programming language: JavaScript, not TypeScript.
- Database: PostgreSQL.
- Frontend: HTML, CSS and JavaScript.
- PDF preview: PDF.js.
- PDF processing: pdf-lib.

### Planned Printing Architecture

- Separate Local Print Service.
- Initial target platform: Windows Owner computer.
- Use the operating system's print system and installed printer drivers.
- Browser-only printing is not sufficient for reliable printer management.

The exact Local Print Service implementation technology remains open.

---

## 3. Discussed Print Options

### Page Selection

- All (default).
- Odd.
- Even.
- Custom page range.

### Paper Sizes Discussed

- A0
- A1
- A2
- A3
- A4
- A5
- A6
- B4
- B5
- B6
- Letter
- Legal
- Executive
- Tabloid

Actual available paper sizes must be filtered according to the selected printer and driver capabilities.

### Color Modes

- Black & White (B&W).
- Color.

### Sides

- One-sided (Simplex).
- Double-sided (Duplex).

### Copies

- Multiple copies are planned.
- The default and pricing rules must be confirmed.

### Discussed Initial Rates

- B&W: ৳5 per page.
- Color: ৳10 per page.

These are discussed rates. Final pricing rules, including copies and duplex printing, still require confirmation.

---

## 4. Storage Direction

### Confirmed Direction

- Use private temporary file storage.
- Store order metadata separately from document contents.
- Store file location and expiry information in the database.
- Keep order history after document deletion.
- Do not permanently store customer document contents as part of order history.

### Planned Storage Behaviour

- Pending orders need persistent file backing.
- Delete documents after confirmed completion or cancellation.
- Failed jobs may retain files for a limited retry period.
- Cleanup should retry failed deletions.
- Enforce upload size, type, page and concurrency limits.
- Repeated submission requests should be idempotent.

### Current Implementation Note

- PDF files are currently stored in the local `temp_uploads` directory.
- The database stores `file_storage_key` and `expires_at`.
- Current automatic expiry is 24 hours after order creation.
- The existing cleanup process clears the file reference and deletes expired files.
- Deletion after confirmed completion or cancellation and limited failed-job retention are future improvements.

---

## 5. Printer Integration Notes

### Architecture

- Browser-only printing is insufficient for reliable multi-printer selection, queue control and status monitoring.
- Local Print Service should run on the Owner computer.
- The service should communicate with the Printora backend.
- The service should use the Owner computer's operating system print system and installed drivers.

### Printer Management

- Detect installed printers.
- List available printers.
- Allow Owner to select a printer.
- Support multiple installed printers.
- Return print job IDs where supported.
- Support queue management where available.

### Printer Status

- Status availability depends on printer model, driver and operating system.
- Report only information provided reliably by the printer, driver or OS.
- Report paper, ink and toner details only when available.
- Otherwise display Unknown and request manual checking.
- A print-system completion signal does not always prove that every physical page printed correctly.

### Initial Development Testing

- Microsoft Print to PDF is available on the current Windows development computer.
- It can be used as a virtual printer for initial detection and print submission tests.
- It cannot verify physical paper output, ink, toner or hardware status.

---

## 6. Duplicate Prevention and Order Reliability

Planned requirements:

- Each order has a unique identifier.
- Repeated customer submission requests should be idempotent.
- An order should be claimed atomically before printing.
- Concurrent Owner devices must not start the same order twice.
- Cancellation and print-start operations must be coordinated.
- Print attempts and results should be recorded.
- Retry behaviour must avoid accidental duplicate physical printing.

---

## 7. Current Implementation Status

### Implemented

- Customer PDF upload.
- Server-side PDF validation.
- PDF page count detection.
- PDF preview using PDF.js.
- All, Odd, Even and Custom page selection.
- Paper size selection.
- Black & White and Color selection.
- Single-sided and Double-sided selection.
- Initial server-side price calculation.
- PostgreSQL order storage.
- Unique order IDs.
- Admin order dashboard.
- Order status update.
- Temporary PDF storage.
- 24-hour expiry and cleanup.
- Admin PDF preview containing only selected pages.

### Not Yet Implemented

- Customer tracking page and tracking secret.
- Owner authentication.
- Copies selection.
- Owner-side print setting adjustment.
- Printer detection.
- Local Print Service.
- Printer selection.
- Print queue.
- Print job IDs.
- Actual printer submission.
- Printer status reporting.
- Atomic print-job claiming.
- Idempotent order submission.
- Cleanup retries.
- Production-grade private document access.

---

## 8. Open Decisions

These decisions are not yet finalized.

### Document Support
- Which document formats should be supported?
- Will DOC/DOCX be supported?
- Which conversion method will be used?

### Upload and Storage
- Maximum upload size.
- Maximum page count.
- Maximum active orders.
- Final retention duration.
- Failed-job retry retention duration.
- Storage location for production deployment.

### Printing
- Exact target printer models.
- Local Print Service implementation technology.
- Supported printer capabilities.
- Duplex pricing: per printed page or per physical sheet.
- Copies pricing.
- How to handle partial printing and uncertain completion.

### Payment
- Payment timing.
- Failed-job refund or credit policy.
- Partial-print compensation policy.

### Customer Tracking
- Separate tracking secret/token.
- Email-based recovery.
- Another secure tracking method.

### Security
- Owner authentication method.
- Local Print Service authentication.
- Secure backend-to-service communication.
- Customer document access authorization.

---

## 9. Decision Management Rules

- Confirmed decisions must be recorded in this file.
- Open decisions must remain explicitly marked as unresolved.
- Do not silently convert a discussed option into a confirmed requirement.
- Update the PRD and Development Phases when a major decision changes.
- Preserve existing working features when implementing new functionality.
- Use complete, testable implementation steps.
- Prefer server-side validation for important business rules.
- Never invent printer capabilities or hardware status.
