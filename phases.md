# Development Phases

## Phase 1 — Core order workflow
- Customer upload UI and server-side file validation.
- Create unique order ID and persist order metadata.
- Customer status/tracking page.
- Owner login and order dashboard.
- Basic statuses and cancellation before printing.
- Temporary private storage and cleanup policy.

**Acceptance:** A valid upload creates one order; interrupted/invalid uploads do not create a ready order; repeated submission does not create duplicates.

## Phase 2 — Document preview and pricing
- Generate preview and detect page count for supported documents.
- Convert DOC/DOCX to a consistent print-ready representation if those formats are supported.
- Add page selection, paper size, color mode, copies, and sides.
- Owner can review and adjust settings.
- Server calculates and snapshots price.

**Acceptance:** Invalid page ranges are rejected; price is recalculated from validated settings; Owner confirms the final settings before printing.

## Phase 3 — Local printing integration
- Build Local Print Service for the Owner computer.
- List installed printers and submit jobs through the OS print system/driver.
- Add printer selection, queue, and job IDs.
- Add pause/cancel/retry where supported.
- Report available printer status; show `Unknown` for unavailable details.

**Acceptance:** A confirmed order can be sent to the selected printer; service/driver errors are visible; no unsupported status is invented.

## Phase 4 — Reliability and security
- Atomic order claiming and print-start/cancel coordination.
- Prevent concurrent duplicate print attempts.
- Secure customer tracking and private file access.
- Rate limits, quotas, upload validation, and owner authorization.
- Cleanup retries, logs, monitoring, and database backup.

**Acceptance:** Two Owner devices cannot start the same order concurrently; unauthorized users cannot access documents; cleanup failures are retried.

## Phase 5 — Testing and deployment
- Test upload interruptions, large files, invalid formats, server restart, and concurrent uploads.
- Test offline/busy/error printer scenarios and partial print handling.
- Test supported paper sizes, duplex, B&W/color, and copies on actual target printers.
- Test cancellation timing, duplicate submissions, and recovery.
- Document installation and support steps for the Owner computer.

**Acceptance:** Critical workflows pass on the actual deployment environment and target printers.

## Suggested MVP scope
Start with one Owner computer, a small set of supported document formats, one Local Print Service, and a limited set of tested printers. Add more printer models only after verifying their driver capabilities.
