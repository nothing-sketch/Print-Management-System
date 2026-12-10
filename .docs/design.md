
# Printora — UI / UX Design Notes

## 1. Design Goals

Printora should provide a simple, clear and reliable experience for both customers and the Owner.

Main goals:
- Keep customer order submission simple.
- Make upload and document validation progress visible.
- Show print settings and estimated pricing clearly.
- Prevent accidental duplicate orders and print jobs.
- Make printer availability understandable.
- Require confirmation before important or destructive actions.
- Provide clear feedback when something goes wrong.
- Support accessible interaction and readable status information.

---

## 2. Customer Flow

The main customer journey:

1. Upload a document.
2. Show upload progress.
3. Validate the uploaded document.
4. Display validation results.
5. Show document preview and detected page count.
6. Display initial print settings.
7. Calculate and show estimated price.
8. Ask for confirmation before submitting.
9. Create the order.
10. Display Order ID and private tracking code.
11. Allow the customer to track order status.
12. Show whether cancellation is still available.

The customer should clearly understand when an order has been submitted successfully.

---

## 3. Customer Upload States

The upload interface should support the following states.

| State | Expected UI behaviour |
|---|---|
| Selecting file | Allow the customer to choose a document |
| Uploading | Show progress and disable repeated submission |
| Upload interrupted | Explain the interruption and offer retry |
| Validating | Show that the server is checking the document |
| Ready for settings | Allow print configuration |
| Order submitted | Show Order ID and private tracking code |
| Upload rejected | Explain the rejection reason and accepted formats or limits |

### 3.1 Upload Interrupted

If upload is interrupted:
- Do not create a ready-to-print order.
- Show a clear error message.
- Allow retry.
- Avoid creating duplicate uploads or orders.
- Clean up incomplete temporary files where possible.

### 3.2 Upload Rejected

Explain the reason in plain language.

Possible reasons:
- Unsupported file format.
- File exceeds the size limit.
- Invalid document content.
- Corrupted PDF.
- Page count exceeds the allowed limit.
- Document processing failed.

Display accepted formats and limits near the upload control.

---

## 4. Customer Order Configuration

The customer configuration screen should display:

- Document name.
- Detected page count.
- Document preview.
- Page selection.
- Paper size.
- Color mode.
- Number of copies.
- Print sides.
- Estimated price.

### 4.1 Page Selection

Supported options:
- All pages.
- Odd pages.
- Even pages.
- Custom page ranges.

Custom page ranges must be validated before order submission.

### 4.2 Print Settings

Available settings:
- Paper size.
- Black & White or Color.
- Number of copies.
- One-sided or Duplex.

Only offer settings that the system can process or the selected printer supports.

### 4.3 Price Display

- Display estimated price before submission.
- Explain the pricing basis.
- Recalculate when settings change.
- Clearly distinguish estimated price from final price.
- Show any Owner-adjusted final price before print confirmation.

---

## 5. Order Confirmation and Tracking

Before submission, show a summary of:
- Document name.
- Selected pages.
- Total printable pages.
- Paper size.
- Color mode.
- Copies.
- Print sides.
- Estimated price.

Require an explicit customer confirmation.

After successful order creation, display:
- Order ID.
- Private tracking code.
- Current order status.
- Tracking instructions.
- Cancellation availability.

Do not expose private tracking information through a public Order ID alone.

---

## 6. Owner Dashboard

### 6.1 Main Order List

The main dashboard should display:

- Order ID.
- Submission time.
- Current status.
- Document name.
- Page count.
- Estimated or final price.
- Available actions.

Provide:
- Search by Order ID.
- Status filtering.
- Date filtering.
- Order history access.
- Last updated information.

### 6.2 Order Detail View

The order detail screen should contain:

- Document preview.
- Original document information.
- Selected page range.
- Print settings.
- Price breakdown.
- Status history.
- Print attempts.
- Available actions.
- File availability information.

### 6.3 Before Printing

Display a final review containing:

- Selected printer name and model where available.
- Paper size.
- Color mode.
- Number of copies.
- One-sided or Duplex.
- Selected pages.
- Total printable pages.
- Final price.
- Printer/service availability.

Require explicit Owner confirmation before submitting the job.

---

## 7. Owner Preview and Settings

The Owner should be able to review and adjust:

### 7.1 Page Selection

- All.
- Odd.
- Even.
- Custom.

Validate custom page ranges against the actual document page count.

### 7.2 Paper and Page Fit

Allow:
- Supported paper size selection.
- Fit-to-page behaviour.
- Actual-size printing where supported.

Do not silently apply unsupported settings.

### 7.3 Color and Sides

Allow:
- Black & White.
- Color.
- One-sided.
- Duplex where supported.

### 7.4 Copies and Pricing

- Allow copies adjustment.
- Recalculate printable page count and price.
- Show the updated price before confirmation.
- Preserve the original customer-submitted settings and pricing snapshot for history.

### 7.5 Preview Validation

If document preview is uncertain or conversion fails:
- Do not mark the document as print-ready.
- Display a clear error.
- Request a supported document when necessary.
- Require successful validation before printing.

---

## 8. Printer Status Presentation

Display printer status using clear text labels.

| Status | Meaning |
|---|---|
| Ready | Printer is reported ready |
| Busy | Printer is processing another job |
| Offline | Printer is reported offline |
| Paper out | Driver or service explicitly reports no paper |
| Ink/Toner low | Driver or service reports low ink or toner |
| Ink/Toner empty | Driver or service reports empty ink or toner |
| Error | Printer or driver reports an error |
| Unknown | Status cannot be reliably determined |

### 8.1 Status Rules

- Do not treat Unknown as Ready.
- Do not invent toner, ink or paper information.
- Show the source or last update time when useful.
- Display service availability separately from printer status.
- Provide an Owner manual-check confirmation when automatic status is unavailable.

### 8.2 Last Updated

Show:
- Last status update time.
- Local Print Service connection state.
- Selected printer status.
- Whether the information may be outdated.

---

## 9. Print Job Actions

### 9.1 Print

Opens the order review and printer selection interface.

### 9.2 Confirm & Print

- Shows the final print configuration.
- Requires explicit confirmation.
- Submits one identified print job.
- Prevents repeated submissions while the request is processing.
- Uses server-side idempotency.

### 9.3 Pause

Display only when supported by the OS, driver or service.

### 9.4 Cancel

Display only when cancellation is supported and the job has not passed the point where cancellation is possible.

Explain when cancellation cannot be guaranteed.

### 9.5 Retry

- Display only when retry is appropriate.
- Preserve previous print-attempt records.
- Warn about possible duplicate output.
- Require explicit confirmation when the previous result is uncertain.
- Take partial printing into account.

---

## 10. Accessibility and Clarity

### 10.1 Plain Language

Use simple messages for:
- Upload errors.
- Validation failures.
- Printer errors.
- Service disconnections.
- Failed print jobs.
- Cancellation failures.

Avoid showing raw server errors to customers.

### 10.2 Confirmation

Require confirmation for:
- Order cancellation.
- Final print submission.
- Retry after an uncertain or partial print.
- Other destructive actions.

### 10.3 Duplicate Submission Prevention

- Disable repeated submit buttons while requests are in progress.
- Show loading or processing feedback.
- Use server-side idempotency.
- Do not depend only on frontend button disabling.

### 10.4 Status Accessibility

- Do not rely on color alone.
- Use text labels and meaningful icons.
- Maintain readable contrast.
- Provide visible focus indicators.
- Use clear button labels.
- Ensure errors are understandable without visual color cues.

---

## 11. UI States and Error Handling

Every important screen should account for:

- Loading.
- Empty state.
- Success.
- Validation error.
- Network error.
- Permission error.
- Unavailable service.
- Unknown status.
- Expired document.
- Failed operation.

When an action fails, explain:
1. What happened.
2. Whether the order or job was affected.
3. What action is safe to take next.

Avoid suggesting a retry when it could create duplicate printing.

---

## 12. Current UI Implementation Status

### Implemented

- Customer PDF upload interface.
- PDF preview.
- Page count display.
- Page selection.
- Paper size selection.
- Color selection.
- Single-sided and double-sided selection.
- Estimated price display.
- Order submission.
- Basic Owner order dashboard.
- Order status display.
- Admin selected-page PDF preview.

### Planned

- Upload progress and detailed upload states.
- Secure customer tracking.
- Customer cancellation.
- Owner authentication.
- Owner settings adjustment.
- Copies selection.
- Final print review screen.
- Printer selection interface.
- Live Local Print Service status.
- Printer status presentation.
- Print queue controls.
- Retry warnings.
- Accessible status and error improvements.

---

## 13. UI / UX Decisions Still Open

- Final visual theme and color palette.
- Responsive mobile layout details.
- Customer tracking page layout.
- Private tracking code presentation and recovery.
- Exact upload size and page limits.
- Final order status labels.
- Printer status refresh interval.
- Manual printer-check confirmation behaviour.
- Detailed price breakdown layout.
- Owner dashboard table and card layout.
