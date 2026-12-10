
# Printora — System Architecture

## 1. Architecture Overview

Printora is a web-based print order management system.

Customers upload documents, configure print preferences, submit orders and track their status.

The Owner reviews orders, adjusts print settings, selects an installed printer and confirms printing.

A separate Local Print Service runs on the Owner's computer and communicates with the operating system's print system and installed printer drivers.

The architecture separates customer interaction, order processing, document storage, printing and background maintenance.

---

## 2. System Components

### 2.1 Customer Web App

Responsibilities:
- Document upload.
- Upload validation feedback.
- Document preview.
- Print setting selection.
- Estimated pricing display.
- Order submission.
- Order ID and tracking information.
- Order status tracking.
- Cancellation before printing starts.

### 2.2 Owner Dashboard

Responsibilities:
- Owner authentication.
- Order listing and filtering.
- Order review.
- Document preview.
- Print setting adjustments.
- Final price review.
- Printer selection.
- Print confirmation.
- Queue management.
- Job status and error monitoring.
- Order history.

### 2.3 Backend API

Responsibilities:
- Customer and Owner API endpoints.
- Upload validation.
- Order creation.
- Server-side pricing.
- Authentication and authorization.
- Order status transitions.
- Tracking authorization.
- Print-job creation.
- Atomic order claiming.
- Local Print Service communication.
- Duplicate submission prevention.

### 2.4 Database

Stores:
- Order metadata.
- Unique order identifiers.
- Customer tracking token hashes.
- Pricing snapshots.
- Print settings.
- Selected pages.
- File references and expiry metadata.
- Print job records.
- Print attempt records.
- Status history.
- Submission request identifiers.
- Audit information.

Document bytes should not be stored permanently as order metadata.

### 2.5 Private Temporary File Storage

Stores:
- Original uploaded documents.
- Converted print-ready documents.
- Generated selected-page PDFs.
- Preview artifacts where necessary.

Requirements:
- Files must not be served from public web folders.
- Use persistent storage for pending orders.
- Store file references in the database.
- Apply retention and expiry rules.
- Restrict file access through authorization.
- Prevent public caching of customer documents.

### 2.6 Document Processing Worker

Responsibilities:
- Validate document content.
- Detect page count.
- Generate previews.
- Convert supported formats into a consistent print-ready representation.
- Generate selected-page documents.
- Report processing errors.

Processing should happen outside the normal customer request flow where practical.

The worker must enforce file size, page count and processing limits.

### 2.7 Local Print Service

Runs on the Owner's computer.

Responsibilities:
- Communicate with the Printora backend.
- Discover installed printers where supported.
- List available printers.
- Submit print jobs through the OS print system and installed drivers.
- Apply supported print settings.
- Maintain local queue information.
- Generate or retrieve print-job identifiers.
- Report available status and errors.
- Support pause, cancel and retry where supported.
- Recover from service interruptions.

The service must not invent printer capabilities or hardware status.

Initial target platform: Windows.

### 2.8 Cleanup Worker

Responsibilities:
- Find expired files.
- Delete expired source documents.
- Delete generated print-ready files.
- Delete preview artifacts according to retention rules.
- Retry failed deletion operations.
- Update file cleanup records.
- Preserve order metadata and history.

Cleanup operations must be idempotent.

### 2.9 Printer / OS Print Queue

The operating system's print queue and installed printer driver receive jobs from the Local Print Service.

Responsibilities:
- Process submitted print jobs.
- Apply supported printer settings.
- Expose available job and printer status.
- Report driver or operating system errors where supported.

The system must distinguish between job submission and confirmed physical printing.

---

## 3. High-Level System Flow

```text
                    CUSTOMER
                       |
                       v
                Customer Browser
                       |
                       v
                  Backend API
                       |
              Upload + Order Request
                       |
             +---------+---------+
             |                   |
             v                   v
     Private Temporary       Database
       File Storage        Order Metadata
             |
             v
     Document Processing
          Worker
             |
       Validate / Convert
       Preview / Page Count
             |
             v
         Database
       Updated Order
             |
             v
       Owner Dashboard
             |
       Review and Adjust
        Final Settings
             |
       Owner Confirmation
             |
             v
          Backend API
             |
       Authorized Job Request
             |
             v
       Local Print Service
       on Owner Computer
             |
             v
       OS Print Queue / Driver
             |
             v
           Printer
             |
             v
       Local Print Service
       Job Result / Status
             |
             v
          Backend API
             |
             v
          Database
       Status / Job History


       Cleanup Worker
             |
             v
     Private Temporary
       File Storage
             |
             v
       Database Metadata
```

---

## 4. Storage Architecture

### 4.1 Document Storage

Document bytes remain in private temporary storage.

The database stores:
- File identifier.
- Storage location.
- File type.
- File size.
- Creation time.
- Expiry time.
- Processing status.
- Cleanup status.

Original uploads and generated files should be tracked separately.

### 4.2 Persistence

Storage must have persistent backing.

A server restart must not automatically erase pending order documents.

The Local Print Service must not depend on browser memory to access print jobs.

### 4.3 Retention Policy

Planned behaviour:

- Keep documents while an order is pending or queued.
- Delete documents after confirmed completion or cancellation, subject to the configured policy.
- Retain failed-job documents for a limited retry window.
- Expire files after the retry window.
- Retry failed deletion operations.
- Preserve order metadata after document deletion.

Exact retention durations remain configurable and are not yet finalized.

### 4.4 Cleanup Safety

Cleanup must:
- Be idempotent.
- Detect missing files safely.
- Retry temporary deletion failures.
- Avoid deleting files belonging to active print jobs.
- Record cleanup results.
- Preserve database order history.

---

## 5. Local Printing Boundary

The web application does not directly control installed printer drivers.

The Local Print Service runs on the Owner's computer and communicates with the operating system's print system.

### 5.1 Printer Discovery

Where supported, the service should:
- Discover installed printers.
- Return printer names and identifiers.
- Identify the default printer.
- Report available printer status.
- Report supported capabilities.

### 5.2 Print Submission

The service should:
- Receive an authorized print request.
- Verify the requested document is available.
- Validate the selected printer.
- Apply supported print settings.
- Submit the job to the OS print queue.
- Return a job identifier where available.
- Report submission errors.

### 5.3 Printer Status

Possible states:
- Ready.
- Offline.
- Busy.
- Error.
- Unknown.

Only report states supported by the operating system, driver or printer.

Ink, toner and paper information must only be displayed when reliably available.

### 5.4 Service Availability

The Owner computer and Local Print Service must be running and connected for local printing.

Orders may remain queued on the server while the Owner computer or service is unavailable.

### 5.5 Initial Development Testing

Microsoft Print to PDF can be used as a virtual printer.

It can test:
- Printer detection.
- Printer selection.
- Print request submission.
- Basic print configuration flow.

It cannot verify:
- Physical paper output.
- Ink or toner status.
- Actual hardware readiness.
- Physical print completion.

---

## 6. Order and Print Job Status Model

### 6.1 Suggested Order States

```text
Pending
   |
   v
Claimed
   |
   v
Printing
   |
   +-------> Completed
   |
   +-------> Failed
   |
   +-------> Partially Printed

Other possible states:
Cancelled
Paused
File Missing
```

### 6.2 Status Definitions

| Status | Meaning |
|---|---|
| Pending | Order is awaiting Owner review |
| Claimed | An Owner or print process has reserved the order |
| Printing | Print job has started according to available system information |
| Completed | Completion has been confirmed according to the defined completion policy |
| Failed | Print operation failed |
| Partially Printed | Some output may have been produced, but the full job was not completed |
| Cancelled | Order was cancelled before printing started |
| Paused | Print processing is paused where supported |
| File Missing | Required document is unavailable |

### 6.3 Separate Print Job States

Keep print-job and print-attempt states separate from the overall order status where practical.

An order may have multiple print attempts if a retry is explicitly authorized.

Do not mark an order Completed solely because the OS accepted a print job.

---

## 7. Reliability and Concurrency

### 7.1 Unique Identifiers

Use:
- Unique order IDs.
- Customer submission request IDs.
- Print-job IDs.
- Print-attempt IDs.

### 7.2 Idempotent Order Creation

Repeated submission requests with the same request identifier must not create duplicate orders.

### 7.3 Atomic Order Claiming

Before printing:
- Atomically claim the order.
- Ensure only one active print attempt can own it.
- Reject conflicting claims.
- Record the claim and its owner.

### 7.4 Cancellation Coordination

Cancellation and print-start operations must use server-side state transitions or locking.

An order must not be treated as safely cancelled if printing may already have started.

### 7.5 Retry Behaviour

- Retry requires explicit control.
- Show a duplicate-print warning when the previous result is uncertain.
- Treat partial output carefully.
- Preserve print-attempt history.
- Do not automatically resend an uncertain print job.

### 7.6 Persistent Queue

Use database-backed job records or another persistent queue.

Do not rely only on browser memory or an in-memory server queue.

---

## 8. Security Boundaries

### 8.1 Owner Authorization

- Owner routes require authentication.
- Owner operations require authorization.
- Printer management endpoints must not be publicly accessible.
- Print confirmation must require an authorized Owner action.

### 8.2 Customer Tracking

- Customer tracking uses an unguessable secret or token in addition to the Order ID.
- Store token hashes rather than raw secrets where practical.
- Do not expose private order documents through public tracking endpoints.

### 8.3 Document Access

- Documents remain private.
- File access requires authorization checks or short-lived signed links.
- Avoid public caching of customer documents.
- Validate file ownership and order association before processing or printing.

### 8.4 Upload Validation

Validate:
- File extension.
- MIME type.
- Actual file content.
- File size.
- Page count.
- Document processing limits.

Never rely only on the client-provided file name or MIME type.

### 8.5 Rate Limits and Quotas

Apply:
- Upload rate limits.
- File size limits.
- Page count limits.
- Active-order limits.
- Processing concurrency limits.
- Print submission limits where appropriate.

### 8.6 Local Service Security

- Authenticate backend-to-service communication.
- Restrict accepted print requests.
- Validate job and document references.
- Avoid exposing unrestricted local printer controls to public clients.
- Protect local service credentials.

---

## 9. Current Architecture Implementation Status

### Implemented

- Customer Web App.
- Express Backend API.
- PostgreSQL database connection.
- PDF upload and validation.
- PDF preview and page count.
- Selected-page PDF generation.
- Temporary local file storage.
- Database order metadata.
- Basic Owner/Admin dashboard.
- Order status update.
- 24-hour file expiry and cleanup.

### Planned

- Customer tracking and secure cancellation.
- Owner authentication and authorization.
- Document Processing Worker.
- Separate Cleanup Worker.
- Persistent production file storage.
- Local Print Service.
- Printer discovery and selection.
- Persistent print queue.
- Print job and attempt records.
- Atomic order claiming.
- Idempotent order creation.
- Secure backend-to-service communication.
- Advanced monitoring and recovery.

---

## 10. Architecture Decisions Still Open

- Supported document formats.
- DOC/DOCX conversion technology.
- Document Processing Worker implementation.
- Production file storage provider.
- Final file retention durations.
- Exact Local Print Service technology.
- Windows print integration method.
- Printer capability detection method.
- Print completion verification policy.
- Customer tracking secret recovery method.
- Duplex pricing basis.
- Copies pricing.
- Payment and failed-print compensation policy.

These remain open until explicitly confirmed.
