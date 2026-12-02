# System Rules and Validation

## 1. Upload rules
- Accept only configured file types.
- Enforce maximum file size, page count, and upload rate.
- Validate actual file content server-side; do not trust filename extension alone.
- An incomplete upload cannot become a print-ready order.
- Reject corrupted or unsupported documents with a clear message.
- Do not expose document files through public permanent URLs.

## 2. Order rules
- Each order has a unique Order ID.
- Repeated requests with the same idempotency key return the existing result instead of creating another order.
- Multiple intentional orders are allowed; each gets a distinct ID.
- Customer cancellation is allowed only before the order enters the non-cancellable print-start state.
- Order transitions are validated on the server.
- Keep an audit trail for status, price, settings, and print attempts.

## 3. Print rules
- Owner reviews preview and settings before confirming print.
- Only one active print attempt may exist for an order at a time.
- Confirm printer and settings before sending the job.
- Use the printer's supported options where available.
- Do not mark `Completed` merely because the job was submitted.
- If output may be partial, show `Partially Printed` or `Needs Owner Check`.
- Require a warning/confirmation before retrying a potentially partial job.

## 4. Status rules
Suggested order states:
- `Pending`
- `Claimed`
- `Printing`
- `Completed`
- `Cancelled`
- `Failed`
- `Partially Printed`
- `File Missing`

Suggested printer/service states:
- `Ready`
- `Busy`
- `Offline`
- `Error`
- `Unknown`

Only show detailed conditions such as paper-out or ink/toner-low when reported by the printer/driver/service.

## 5. Pricing rules
- Calculate price on the server using validated settings.
- Save the final rate and total as an order price snapshot.
- Recalculate when Owner changes settings before print confirmation.
- Validate copies as a positive integer.
- Validate page ranges and compute selected page count server-side.
- Clearly state whether duplex is charged per printed page or physical sheet before launch.
- Define payment, refund, and partial-print policy before accepting payments.

## 6. Cancellation and cleanup
- Cancellation must coordinate with print-start so the two actions cannot silently race.
- If a job has already reached the printer queue, attempt cancellation where supported and report the actual result.
- Mark files for cleanup after confirmed completion/cancellation according to retention rules.
- Keep failed jobs only for the configured retry period.
- Cleanup failures must be logged and retried.
- Apply the same retention rules to source files, converted files, and previews.

## 7. Security rules
- Owner dashboard requires authentication and authorization.
- Customer tracking requires a private token/secret, not only a guessable order ID.
- File downloads require authorization or short-lived signed access.
- Apply rate limits and quotas to public upload endpoints.
- Keep files private and avoid public caching.
- Do not log document contents or sensitive document text.
