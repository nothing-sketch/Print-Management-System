# System Architecture

## 1. Components
1. **Customer Web App** — upload, settings, order submission, tracking, cancellation.
2. **Owner Dashboard** — order review, preview adjustments, printer selection, queue controls.
3. **Backend API** — validation, order creation, pricing, authorization, status transitions.
4. **Database** — order metadata, pricing snapshot, job attempts, status history, expiry metadata.
5. **Private Temporary File Storage** — original uploads and generated print-ready files.
6. **Document Processing Worker** — safe conversion/preview/page-count generation for supported formats.
7. **Local Print Service** — runs on the Owner's computer and communicates with the operating system's print system and installed drivers.
8. **Cleanup Worker** — removes expired files and retries failed cleanup.
9. **Printer / OS Print Queue** — receives and processes jobs through the installed driver.

## 2. High-level flow
```text
Customer Browser
   -> Backend API: upload + order request
   -> Private Temporary Storage: source file
   -> Document Worker: validate / convert / preview / page count
   -> Database: order + price snapshot + status
   -> Owner Dashboard: review and confirm
   -> Backend: authorized print-job request
   -> Local Print Service
   -> OS Print Queue / Driver
   -> Printer
   -> Local Print Service: available result/status
   -> Backend + Database: update status
```

## 3. Storage approach
- Keep document bytes in private temporary storage, not in public web folders.
- Keep metadata and file references in the database.
- Use persistent storage so a server restart does not automatically erase pending files.
- Delete files after confirmed completion or cancellation, subject to the configured retention and retry policy.
- Keep failed jobs for a limited retry window; then expire them.
- Cleanup must be idempotent and retry deletion failures.
- Track source files, converted files, and preview artifacts under the same retention policy.

## 4. Local printing boundary
The web app does not directly control a printer driver. The Local Print Service runs on the Owner's computer and uses the OS print system/driver. It should:
- discover installed printers where supported;
- submit jobs with supported settings;
- maintain a local queue and job identifiers;
- report available status and errors;
- avoid claiming detailed hardware status when the driver does not expose it.

The Owner computer and service must be online for local printing. Orders may remain queued on the server while they are unavailable.

## 5. Status model
Suggested order states:
`Pending -> Claimed -> Printing -> Completed`

Other states:
`Cancelled`, `Failed`, `Partially Printed`, `Paused`, `File Missing`.

Use separate print-attempt/job states where possible. Do not mark an order completed solely because a job was submitted to the operating system.

## 6. Reliability and concurrency
- Use unique order IDs, submission request IDs, and print-job IDs.
- Make order creation idempotent for repeated submission requests.
- Atomically claim an order before printing so two devices cannot start it simultaneously.
- Cancellation and print-start must use a server-side state transition/lock.
- Retry only with explicit control and clear duplicate-print warnings, especially after partial output.
- Use a persistent queue or database-backed job record; do not rely only on browser memory.

## 7. Security boundaries
- Owner routes require authentication and authorization.
- Customer tracking uses an unguessable secret/token in addition to the order ID.
- File access uses authorization checks or short-lived signed links.
- Validate file extension, MIME type, actual content, size, and page count.
- Apply rate limits and upload quotas.
- Avoid public caching of customer documents.
