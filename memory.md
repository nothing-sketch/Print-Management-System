# Project Memory / Decisions

This file records decisions discussed so far. Treat unresolved items as open questions, not settled requirements.

## Confirmed direction
- Project: web-based print order system.
- Customer uploads documents through a public customer-facing link.
- Customer phone number is not required.
- Owner has a web dashboard.
- Owner reviews an order and may adjust settings before printing.
- Owner selects from multiple installed printers.
- A Local Print Service on the Owner's computer is the practical bridge between the web app and the OS print system/driver.
- Documents are temporary; order history stores metadata, not permanent document contents.
- Customer can cancel before printing starts.
- Customer can check an order using an Order ID/tracking mechanism.
- System needs order history and duplicate-print prevention.
- Printer status should never be falsely reported as ready when unavailable; use `Unknown` and manual confirmation when necessary.

## Discussed print options
- Page selection: All (default), Odd, Even, Custom.
- Paper sizes discussed: A0–A6, B4–B6, Letter, Legal, Executive, Tabloid. Actual options must be filtered by printer capability.
- Color modes: B&W and Color.
- Rates discussed: B&W ৳5/page; Color ৳10/page.
- One-sided and duplex printing are planned.
- Duplex price basis is not yet confirmed.

## Storage direction
- Private temporary file storage with persistent backing for pending orders.
- Keep order metadata and file location/expiry in the database.
- Delete after confirmed completion or cancellation.
- Failed jobs may remain for a limited retry period.
- Cleanup retries deletion failures.
- Enforce upload size/type/page and concurrency limits.
- Repeated submission requests should be idempotent.

## Printer integration notes
- Browser-only printing is insufficient for reliable multi-printer selection, queue control, and status monitoring.
- Local Print Service should use the Owner computer's OS print system and installed drivers.
- Status availability depends on printer model, driver, and OS.
- Report paper/ink/toner details only if the printer/driver provides them; otherwise show `Unknown` and request manual check.
- A print-system completion signal does not always prove every physical page printed correctly.

## Open decisions
- Supported file types and document conversion implementation.
- Upload size/page limits and retention durations.
- Exact printer models and print service technology.
- Duplex pricing: per printed page or per physical sheet.
- Payment timing and failed/partial-print compensation policy.
- Whether tracking uses a separate secret/token, email, or another recovery method.
