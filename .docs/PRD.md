
# Print Order System — Product Requirements Document

## 1. Purpose

Printora is a web-based print shop management system.

Customers can upload documents, configure print preferences, submit orders and track their order status.

The Owner can review orders, adjust print settings, select an installed printer and confirm printing.

A separate Local Print Service running on the Owner's computer communicates with the operating system's print system and installed printer drivers.

The goal is to make the complete workflow manageable from a web-based dashboard.

---

## 2. Users

### Customer
- Uploads documents.
- Selects print preferences.
- Sees estimated pricing.
- Submits print orders.
- Receives an order ID and tracking secret.
- Checks order status.
- Cancels orders while cancellation is permitted.

### Owner
- Authenticates before accessing the dashboard.
- Reviews customer orders.
- Previews uploaded documents.
- Adjusts print settings.
- Selects an installed printer.
- Confirms print jobs.
- Monitors print queue and job results.
- Manages order status and order history.

---

## 3. Main Workflow

1. Customer selects and uploads a supported document.
2. System validates file type, size and document integrity.
3. System detects page count and generates a preview where supported.
4. Customer selects initial print preferences.
5. System calculates an estimated price.
6. Customer submits the order.
7. System generates a unique order ID and saves order metadata.
8. Owner opens the order in the dashboard.
9. Owner reviews the document and customer settings.
10. Owner may adjust page selection, paper size, color mode, copies and sides.
11. System recalculates the final price.
12. Owner selects an installed printer.
13. Owner confirms the final print settings.
14. Local Print Service submits the job through the operating system and printer driver.
15. System records the submission result and updates the order status.
16. Temporary document files are deleted according to the retention policy.
17. Order metadata remains available for order history.

---

## 4. Functional Requirements

### 4.1 Customer Requirements

- Upload supported document formats.
- Reject invalid, corrupted and oversized documents.
- Show clear upload validation and retry messages.
- Prevent incomplete uploads from creating print-ready orders.
- Display document preview and page count where supported.
- Select All, Odd, Even or Custom pages.
- Select paper size.
- Select Black & White or Color.
- Select number of copies.
- Select Single-sided or Double-sided printing.
- View estimated price.
- Receive a unique order ID and tracking secret.
- Check order status securely.
- Cancel an order while it is still cancellable.
- Submit multiple separate orders.

### 4.2 Owner Requirements

#### Dashboard
- Authenticate before dashboard access.
- View all orders.
- Filter orders by status.
- Search orders.
- View order history.
- View order details.

#### Document Review
- Preview uploaded documents.
- View total page count.
- View customer-selected pages.
- View paper size.
- View color mode.
- View copies.
- View Single-sided or Double-sided settings.

#### Order Configuration
- Adjust page selection.
- Adjust paper size.
- Adjust color mode.
- Adjust copies.
- Adjust sides.
- Recalculate price after changes.
- Confirm final settings before printing.

#### Printer Management
- View installed printers.
- Select a printer for an order.
- Identify the default printer where supported.
- Display printer availability.
- Display service connection status.
- Show Unknown when printer status cannot be reliably determined.

#### Print Management
- Confirm print jobs.
- View print queue.
- View print job IDs.
- View queued, printing, completed and failed states.
- Pause, cancel or retry jobs where supported.
- View service and driver errors.
- Prevent duplicate print submissions.

### 4.3 System Requirements

- Validate uploads on the server.
- Calculate page counts server-side.
- Calculate and snapshot order pricing.
- Store order metadata separately from document files.
- Generate selected-page PDFs.
- Maintain valid order status transitions.
- Prevent duplicate order submissions.
- Prevent concurrent duplicate print attempts.
- Maintain an audit trail.
- Apply file expiry and cleanup retries.
- Restrict private document access.
- Authenticate Owner operations.
- Communicate with the Local Print Service securely.

---

## 5. Initial Print Options

### Page Selection
- All
- Odd
- Even
- Custom range

### Color Mode
- Black & White
- Color

### Copies
- Positive integer.
- Default: 1.

### Sides
- Single-sided.
- Double-sided (duplex), if supported by the selected printer.

### Paper Size
- Original Size.
- A4.
- A3.
- Letter.

Available sizes depend on the selected printer and its driver capabilities.

### Initial Pricing

- Black & White: ৳5 per page.
- Color: ৳10 per page.

The server must calculate the price from validated settings.

The duplex pricing basis must be confirmed before final implementation:
- Per printed page, or
- Per physical sheet.

Copies must also be included in the final pricing calculation.

---

## 6. Local Print Service

### Purpose

A separate service running on the Owner's computer that allows the Printora backend to interact with installed printers.

### Initial Platform
- Windows 10 / Windows 11.

### Responsibilities
- Detect installed printers.
- List printer names.
- Identify the default printer where possible.
- Submit print jobs through the operating system's print system.
- Return print job identifiers where supported.
- Report submission errors.
- Report available printer status.
- Handle service disconnection and recovery.

### Printer Status

Possible states include:
- Ready
- Offline
- Busy
- Error
- Unknown

Only report states supported by the operating system, driver or printer.

If toner, ink, paper level or other hardware details are unavailable, show Unknown instead of assuming a value.

### Initial Virtual Printer Testing

Microsoft Print to PDF can be used during development.

It allows the team to test:
- Printer detection.
- Printer selection.
- Print job submission.
- Print configuration flow.

It does not verify physical paper output, toner, ink or hardware status.

---

## 7. Non-Functional Requirements

### Security
- Owner authentication.
- Private document access.
- Secure customer tracking.
- Secure Local Print Service communication.
- Upload validation.
- Rate limits and quotas.
- Protection against duplicate print operations.

### Reliability
- Persistent order metadata.
- Reliable temporary file storage.
- Cleanup retries.
- Print job logging.
- Error recovery.
- Database backup.

### Performance
- Reasonable upload limits.
- Efficient PDF processing.
- Controlled print queue.
- Support for concurrent customer uploads.

### User Experience
- Responsive customer portal.
- Clear upload and validation feedback.
- Clear order status.
- Simple Owner dashboard.
- Visible printer and service status.
- Clear print failure messages.

---

## 8. Important Constraints

- A browser alone cannot reliably control installed printers.
- Printing requires the Owner computer and Local Print Service to be running.
- Printer status detail depends on the printer model, driver and operating system.
- Duplex, paper size and color capabilities vary by printer.
- A successful job submission does not necessarily mean physical printing completed successfully.
- Microsoft Print to PDF is a virtual printer, not a physical printer.
- The initial system will focus on Windows and PDF support.

---

## 9. Current Implementation Status

### Implemented
- Customer PDF upload.
- Server-side PDF validation.
- PDF page count detection.
- PDF preview using PDF.js.
- All, Odd, Even and Custom page selection.
- Paper size selection.
- Black & White and Color selection.
- Single-sided and Double-sided selection.
- Server-side estimated price calculation.
- PostgreSQL order storage.
- Unique order IDs.
- Admin order dashboard.
- Order status updates.
- Temporary PDF storage.
- 24-hour file expiry and cleanup.
- Admin selected-page PDF generation.

### Pending
- Customer tracking page.
- Customer tracking secret.
- Owner authentication.
- Copies selection.
- Owner-side print setting adjustment.
- Printer detection.
- Local Print Service.
- Printer selection.
- Print queue.
- Actual print submission.
- Printer status reporting.
- Secure print job coordination.
- Production deployment.

---

## 10. Decisions Still to Confirm

- Maximum file size.
- Maximum page count.
- Active-order limit.
- Supported document formats.
- DOC/DOCX conversion method.
- Duplex pricing basis.
- Copies pricing.
- Payment timing.
- Refund or credit policy for failed and partial print jobs.
- File retention duration for failed orders.
- Exact target printer models.
- Windows print integration approach.
- Local Print Service authentication method.
