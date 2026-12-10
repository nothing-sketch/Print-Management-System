
# Development Phases

## Phase 1 — Core Order Workflow

### Features
- Customer upload UI and server-side file validation.
- Create unique order ID and persist order metadata.
- Customer order status and tracking page.
- Owner login and order dashboard.
- Basic order statuses and cancellation before printing.
- Temporary private PDF storage.
- Automatic file cleanup after the retention period.
- Keep order history after document deletion.

### Current Progress
- Customer PDF upload implemented.
- Server-side PDF validation implemented.
- PostgreSQL order storage implemented.
- Unique order ID implemented.
- Admin order dashboard implemented.
- Order status update implemented.
- Temporary PDF storage implemented.
- 24-hour PDF expiry and cleanup implemented.
- Selected-page PDF generation implemented.
- Customer tracking page and Owner authentication are pending.

### Acceptance
A valid upload creates one order. Invalid or interrupted uploads must not create a ready order. Repeated submissions must not create duplicate orders.

---

## Phase 2 — Document Preview and Pricing

### Features
- Generate document preview.
- Detect document page count.
- Support PDF initially.
- Add DOC/DOCX support only after selecting a reliable conversion method.
- Page selection:
  - All
  - Odd
  - Even
  - Custom page range
- Paper size selection.
- Black & White and Color printing.
- Copies selection.
- Single-sided and Double-sided printing.
- Server-side price calculation.
- Owner can review and adjust customer settings.
- Owner confirms final print settings before printing.

### Current Progress
- PDF preview implemented using PDF.js.
- PDF page count detection implemented.
- All, Odd, Even and Custom page selection implemented.
- Paper size selection implemented.
- Black & White and Color selection implemented.
- Single and Double-sided selection implemented.
- Initial pricing implemented:
  - B&W: ৳5/page
  - Color: ৳10/page
- Server-side price calculation implemented.
- Admin selected-page PDF generation implemented.
- Copies selection and Owner settings adjustment are pending.

### Acceptance
Invalid page ranges must be rejected. Price must be recalculated using validated settings. Owner must confirm the final settings before printing.

---

## Phase 3 — Local Printing Integration

### Goal
Build a Local Print Service that runs on the Owner's Windows computer and communicates with the Printora server.

### Features

#### 3.1 Local Print Service
- Build a separate Node.js Local Print Service.
- Run the service on the Owner computer.
- Communicate securely with the Printora backend.
- Detect installed Windows printers.
- List available printers.
- Identify the default printer.
- Detect printer availability where supported.

#### 3.2 Printer Management
- Display installed printers in the Owner Dashboard.
- Allow Owner to select a printer for each order.
- Support multiple installed printers.
- Display printer name and available status.
- Show Unknown when detailed printer status cannot be obtained.

#### 3.3 Print Queue
- Create a print queue for confirmed orders.
- Store print job IDs.
- Display queued, printing, completed and failed states.
- Prevent duplicate print submissions.
- Allow pause, cancel and retry where supported.

#### 3.4 Print Configuration
- Apply selected pages.
- Apply paper size.
- Apply Black & White or Color mode.
- Apply copies.
- Apply Single-sided or Double-sided settings.
- Check printer and driver capabilities.
- Do not offer unsupported settings as available options.

#### 3.5 Print Execution
- Owner reviews the order.
- Owner selects a printer.
- Owner confirms the final settings.
- Local Print Service sends the document through the operating system's print system and installed driver.
- Record the print job result.

#### 3.6 Initial Testing
- Use Microsoft Print to PDF as a virtual printer.
- Test printer detection and print submission without physical hardware.
- Test actual paper printing after a physical printer becomes available.

### Acceptance
A confirmed order can be sent to the selected printer. Service and driver errors must be visible. Unsupported printer status must never be invented.

---

## Phase 4 — Reliability and Security

### Features
- Atomic order claiming.
- Coordinate print-start and cancellation operations.
- Prevent concurrent duplicate print attempts.
- Secure customer order tracking.
- Private document access.
- Owner authentication and authorization.
- Rate limits and upload quotas.
- Upload validation and file security.
- Cleanup retries.
- Operational logs and monitoring.
- Database backup and recovery.
- Secure communication between the backend and Local Print Service.

### Acceptance
Two Owner devices cannot start the same order concurrently. Unauthorized users cannot access private documents. Cleanup failures are retried safely.

---

## Phase 5 — Testing and Deployment

### Testing
- Upload interruptions.
- Large files.
- Invalid and corrupted files.
- Server restart and recovery.
- Concurrent uploads.
- Duplicate order submission.
- Offline printer scenarios.
- Busy printer scenarios.
- Printer and driver errors.
- Partial print handling.
- Supported paper sizes.
- Duplex printing.
- Black & White and Color printing.
- Copies.
- Cancellation timing.
- Print retry and recovery.

### Deployment
- Prepare the production backend.
- Configure the Owner computer.
- Install and configure Local Print Service.
- Document supported printer installation.
- Document service startup and recovery.
- Configure database backup.
- Configure secure file storage and cleanup.

### Acceptance
Critical workflows must pass in the actual deployment environment and on the target printers.

---

## Suggested MVP Scope

Start with:

- One Owner computer running Windows.
- One Local Print Service.
- PDF support initially.
- One or a small number of installed printers.
- Microsoft Print to PDF for initial development testing.
- A limited set of verified printer models.
- Customer upload and order tracking.
- Owner-controlled print review and confirmation.

Add more document formats, printer models and advanced hardware monitoring only after verifying their capabilities.

---

## Development Rules

- Use JavaScript, not TypeScript.
- Backend: Node.js and Express.js.
- Database: PostgreSQL.
- Frontend: HTML, CSS and JavaScript.
- Keep the Local Print Service separate from the web application.
- Validate important data on the server.
- Never trust customer-submitted prices or page selections without validation.
- Never mark a job completed only because it was submitted to the operating system.
- Use Unknown when reliable printer status is unavailable.
- Preserve existing functionality when adding new features.
