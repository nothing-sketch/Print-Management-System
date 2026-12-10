
# Printora — System Rules and Validation

## 1. Purpose

This document defines the mandatory system rules for Printora.

These rules apply to:
- Customer Web App.
- Owner Dashboard.
- Backend API.
- Database.
- Document Processing Worker.
- Local Print Service.
- Cleanup Worker.
- Printer and OS Print Queue.

Frontend validation improves user experience, but the backend is always responsible for enforcing business rules and security.

---

## 2. Upload Rules

### 2.1 Supported File Types

- Accept only configured file types.
- Reject unsupported formats.
- Maintain a centralized list of supported formats.
- Do not assume that every file with an accepted extension is valid.

### 2.2 Upload Limits

Enforce configurable limits for:
- Maximum file size.
- Maximum document page count.
- Upload request frequency.
- Active uploads.
- Processing concurrency.

### 2.3 Server-Side Validation

Validate:
- File extension.
- MIME type.
- Actual file content.
- Document structure.
- File size.
- Page count.
- Processing limits.

Never trust the filename extension or client-provided MIME type alone.

### 2.4 Incomplete Uploads

- An incomplete upload must not become a print-ready order.
- Track upload and processing completion.
- Remove incomplete temporary files according to cleanup rules.
- Allow safe retry where possible.
- Prevent duplicate order creation.

### 2.5 Invalid Documents

Reject corrupted or unsupported documents with a clear error message.

The system must not:
- Mark a failed document as ready.
- Generate a print job from an unvalidated file.
- Expose document contents through public permanent URLs.

---

## 3. Order Rules

### 3.1 Unique Order ID

Every successfully created order must have a unique Order ID.

### 3.2 Idempotent Order Creation

- Customer order submission must support an idempotency key.
- Repeated requests with the same key must return the existing result.
- A repeated request must not create another order.
- Separate intentional submissions must use distinct request identifiers and create distinct Order IDs.

### 3.3 Order State Validation

All order status transitions must be validated on the server.

The frontend must not be allowed to directly set arbitrary order states.

### 3.4 Cancellation

- Customer cancellation is allowed only before the order reaches the non-cancellable print-start state.
- Cancellation must coordinate with print-start.
- A cancellation request must return the actual result.
- Do not report successful cancellation if printing may already have started.

### 3.5 Audit Trail

Maintain an audit trail for:
- Order creation.
- Status changes.
- Price changes.
- Print setting changes.
- Owner actions.
- Cancellation requests.
- Print attempts.
- Retry operations.
- Cleanup operations where relevant.

Preserve important historical values rather than overwriting the only record.

---

## 4. Print Rules

### 4.1 Owner Review

Before printing, the Owner must review:
- Document preview.
- Selected pages.
- Paper size.
- Color mode.
- Copies.
- Print sides.
- Selected printer.
- Final price.

### 4.2 Print Confirmation

Require an explicit Owner confirmation before submitting a print job.

### 4.3 Active Print Attempts

Only one active print attempt may exist for an order at a time.

Use server-side locking or an atomic database transition to prevent concurrent print attempts.

### 4.4 Printer Capability Validation

- Confirm the selected printer.
- Check supported options where available.
- Apply only supported settings.
- Do not silently claim that unsupported settings were applied.
- Report unavailable capabilities clearly.

### 4.5 Completion Rules

Do not mark an order Completed merely because:
- The backend sent a request.
- The Local Print Service accepted a request.
- The operating system accepted a job.

Use the available print result and the defined completion policy.

### 4.6 Partial Output

If some pages may have printed:
- Use Partially Printed or Needs Owner Check.
- Preserve the print-attempt record.
- Do not automatically retry.
- Warn the Owner about possible duplicate pages.
- Require explicit confirmation before retrying.

---

## 5. Status Rules

### 5.1 Suggested Order States

- Pending
- Claimed
- Printing
- Completed
- Cancelled
- Failed
- Partially Printed
- File Missing

### 5.2 Suggested Printer / Service States

- Ready
- Busy
- Offline
- Error
- Unknown

### 5.3 Status Accuracy

- Only report states supported by available evidence.
- Do not treat Unknown as Ready.
- Keep printer status separate from Local Print Service availability.
- Detailed conditions such as Paper Out or Ink/Toner Low may be shown only when explicitly reported by the printer, driver or service.
- Record status update times where appropriate.

### 5.4 Needs Owner Check

Use Needs Owner Check when the system cannot safely determine whether the requested output was fully produced.

This state must prevent an automatic retry that could create duplicate output.

---

## 6. Pricing Rules

### 6.1 Server-Side Calculation

All final price calculations must happen on the backend.

Never trust a price submitted by the customer browser.

### 6.2 Pricing Snapshot

Save the following with each order:
- Applied rate.
- Selected page count.
- Number of copies.
- Color mode.
- Print sides.
- Pricing basis.
- Calculated total.
- Pricing rule/version where applicable.

The saved snapshot preserves the price calculation used for that order.

### 6.3 Owner Adjustments

If the Owner changes settings before print confirmation:
- Validate the new settings.
- Recalculate the printable page count.
- Recalculate the price.
- Save the updated pricing snapshot.
- Display the revised price before confirmation.

### 6.4 Copies Validation

Copies must be a positive integer within the configured maximum.

Reject:
- Zero.
- Negative values.
- Decimal values.
- Invalid text.
- Values above the configured limit.

### 6.5 Page Range Validation

- Validate custom page ranges against the actual document page count.
- Reject invalid or out-of-range pages.
- Calculate selected page count on the server.
- Do not trust a client-provided page count.

### 6.6 Duplex Pricing

Before launch, explicitly define whether duplex printing is charged:
- Per selected printed page, or
- Per physical sheet.

The same pricing rule must be used consistently by the frontend and backend.

### 6.7 Payment and Refund Policy

Before accepting payments, define:
- Payment timing.
- Failed-print handling.
- Partial-print charges.
- Refund eligibility.
- Cancellation refunds.
- Owner adjustment approval.

---

## 7. Cancellation and Cleanup Rules

### 7.1 Cancellation Coordination

Cancellation and print-start must use coordinated server-side state transitions or locking.

They must not silently race.

### 7.2 Cancellation After Queue Submission

If a job has already reached the operating system's print queue:
- Attempt cancellation where supported.
- Record the cancellation request.
- Check the available result.
- Report whether cancellation succeeded, failed or remains uncertain.

Never guarantee cancellation when the OS or driver cannot confirm it.

### 7.3 Cleanup Eligibility

Mark files for cleanup after confirmed completion or cancellation, subject to configured retention rules.

### 7.4 Failed Jobs

Keep failed-job files for the configured retry window.

After the retry window:
- Expire the files.
- Preserve necessary order and attempt history.
- Apply the cleanup policy.

### 7.5 Cleanup Reliability

- Log cleanup failures.
- Retry failed deletion operations.
- Handle already-missing files safely.
- Do not delete files belonging to active jobs.
- Apply the same retention rules to original uploads, converted files and previews.

Cleanup must be idempotent.

---

## 8. Security Rules

### 8.1 Owner Authentication

- Owner dashboard routes require authentication.
- Owner actions require authorization.
- Printer management endpoints must not be publicly accessible.
- Validate authorization on the backend.

### 8.2 Customer Tracking

- Customer tracking requires a private token or secret.
- An Order ID alone is not sufficient authorization.
- Use unguessable tokens.
- Store token hashes where practical.
- Prevent unauthorized access to order details.

### 8.3 File Access

- Keep customer documents private.
- Require authorization or short-lived signed access for downloads.
- Verify the file belongs to the requested order.
- Avoid public caching.
- Do not expose permanent public file URLs.

### 8.4 Upload Protection

Apply:
- Upload rate limits.
- File size quotas.
- Page count limits.
- Active-order limits.
- Processing concurrency limits.

### 8.5 Logging

Never log:
- Document contents.
- Sensitive document text.
- Private tracking secrets.
- Authentication credentials.
- Unnecessary personal information.

Log operational identifiers and error details without exposing document content.

### 8.6 Local Print Service

- Authenticate backend-to-service requests.
- Validate every incoming print request.
- Restrict access to authorized print operations.
- Protect service credentials.
- Do not expose unrestricted printer control to public users.

---

## 9. Enforcement Responsibilities

| Rule | Primary enforcement |
|---|---|
| File type and content validation | Backend / Document Worker |
| File size and page limits | Backend |
| Upload completion | Backend |
| Order ID generation | Backend / Database |
| Idempotency | Backend / Database |
| Order transitions | Backend / Database |
| Owner authorization | Backend |
| Tracking authorization | Backend |
| Pricing | Backend |
| Page selection validation | Backend |
| Printer capability checks | Local Print Service |
| Print submission | Local Print Service |
| Print status reporting | Local Print Service / OS |
| Cleanup and retention | Cleanup Worker |
| Audit history | Backend / Database |

The frontend may display validation feedback but must not replace server-side enforcement.

---

## 10. Implementation Status

### Currently Implemented

- PDF-only upload validation.
- File size limit.
- Server-side PDF parsing.
- Page count detection.
- Order ID generation.
- PostgreSQL order storage.
- Server-side initial price calculation.
- Selected-page PDF generation.
- Basic order status updates.
- Temporary file storage.
- 24-hour expiry cleanup.

### Planned

- Configurable file type and page limits.
- Upload idempotency.
- Order creation idempotency.
- Secure customer tracking.
- Owner authentication and authorization.
- Complete order transition validation.
- Audit history.
- Copies validation and pricing.
- Printer capability validation.
- Print-job and attempt records.
- Atomic order claiming.
- Partial-print handling.
- Reliable cancellation coordination.
- Cleanup retry and monitoring.
- Payment and refund policy.

---

## 11. Rules Before Production Launch

The following must be completed or explicitly addressed before production use:

1. Owner authentication and authorization.
2. Secure customer tracking.
3. Idempotent order submission.
4. Server-side order transition validation.
5. Reliable document storage and access control.
6. Upload quotas and rate limits.
7. Atomic print-job claiming.
8. Print attempt history and retry protection.
9. Cancellation and partial-print handling.
10. Cleanup retry and retention enforcement.
11. Defined pricing and payment policy.
12. Secure Local Print Service communication.

Do not treat a feature as production-ready merely because its basic interface or initial implementation exists.
