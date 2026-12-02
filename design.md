# UI / UX Design Notes

## 1. Customer flow
1. Upload document.
2. Show upload progress and validation results.
3. Show preview, detected page count, and initial print settings.
4. Show estimated price and a clear confirmation step.
5. Create order and display Order ID plus a private tracking code.
6. Show current status and cancellation availability.

## 2. Customer upload states
- `Selecting file`
- `Uploading`
- `Upload interrupted` — offer retry; do not create a ready-to-print order.
- `Validating`
- `Ready for settings`
- `Order submitted`
- `Upload rejected` — explain the reason and accepted formats/limits.

## 3. Owner dashboard
- Main view: order list with ID, submission time, status, page count, and price.
- Order detail: document preview, print settings, status history, and available actions.
- Before printing: show selected printer name/model, paper size, color mode, copies, sides, selected pages, and total price.
- Require explicit confirmation before sending the job.
- Show `Last updated` and service/printer availability.

## 4. Owner preview and settings
Owner can adjust:
- page selection: All / Odd / Even / Custom;
- paper size and fit/actual-size behavior where supported;
- B&W or Color;
- copies;
- one-sided or duplex if supported.

Validate custom ranges and recalculate page count and price before confirmation. If the preview is uncertain or conversion fails, block print-ready status or clearly request a supported file.

## 5. Printer status presentation
Use distinct states:
- `Ready`
- `Busy`
- `Offline`
- `Paper out` (only when reported)
- `Ink/Toner low` or `Empty` (only when reported)
- `Error`
- `Unknown` (when the driver/service cannot determine the condition)

Do not treat `Unknown` as `Ready`. Provide an Owner manual-check confirmation when status data is unavailable.

## 6. Job actions
- `Print` — opens review and printer selection.
- `Confirm & Print` — submits one identified job.
- `Pause`, `Cancel`, `Retry` — shown only when supported and appropriate.
- After possible partial printing, warn before retrying to prevent accidental duplicate pages.

## 7. Accessibility and clarity
- Use plain language for errors.
- Keep destructive actions behind confirmation.
- Disable repeated submit actions while a request is in progress, backed by server-side idempotency.
- Do not rely on color alone to communicate status.
