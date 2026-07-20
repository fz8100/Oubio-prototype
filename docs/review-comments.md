This is now a **real, demo-ready prototype**, not merely a collection of screens.

The strongest part is that it demonstrates Oubio’s actual differentiation:

* The user asks for an outcome instead of navigating the CRM.
* Results appear as proper tables and charts rather than chat messages.
* Writes produce a structured before/after receipt.
* Destructive actions have HITL.
* History records what Oubio changed.
* Undo is version-aware.
* Oubio refuses unsafe undo after someone manually modifies the record.
* Manual review shows **before Oubio → after Oubio → current CRM state**.

That last workflow is particularly valuable. Most “AI copilot” demos stop after making an API call. Yours demonstrates how a production agent should behave when reality changes after its action.

## What looks particularly strong

### The CRM feels credible

Northstar CRM has enough realism to make the demo understandable:

* Dashboard metrics
* Invoice and account navigation
* Real-looking records
* Edit modal
* Charts
* Statuses, dates and amounts

A founder can imagine Oubio being embedded in their own application.

### The Workspace does not look like a chatbot

The large working surface, generated table, result receipt and manual-review interface support your positioning:

> Oubio is an agentic application workspace, not a chat bubble.

### The CRM and Oubio appear connected

The flow of:

```text
Oubio changes invoice
→ History records it
→ User manually changes invoice in CRM
→ Undo detects the newer version
→ Manual review is shown
```

makes the connection feel genuine instead of staged.

## Fix these before recording the final demo

### 1. Query/result mismatch

One screenshot appears to show:

```text
Request: Show overdue invoices
Result heading: Pending
Filter: Pending
```

That is a serious demo inconsistency. Either change the request to:

```text
Show pending invoices
```

or return only overdue invoices with an `Overdue` heading and filter.

A founder may notice this immediately and question whether the agent understood the request.

the issue is i asked for pending invoices and the workspace/oubio fetched pending invoices but request shows heading (overdue)

### 2. Raw ISO date in the update receipt (Check everywhere date is used)

The “After” value displays something like:

```text
2026-08-04T00:00:00.000Z
```

while the “Before” date is formatted normally.

Render both as:

```text
Aug 4, 2026
```

or whichever locale the CRM uses.
This seems like an issue in the codebase everywhere date is being used.

### 3. History drawer overflow

The History panel appears to have a horizontal scrollbar, and some actions feel cramped. The drawer should not scroll sideways.

Make sure:

* Text wraps cleanly.
* Action buttons remain visible.
* Tab labels do not become awkward.
* “Review in Canvas” fits comfortably.
* The drawer works at common laptop widths.

### 4. Static timestamps

Several screens appear to show exactly:

```text
12:00:00 PM
```

Use a realistic timestamp or relative time such as:

```text
Just now
2 minutes ago
```

Repeated static timestamps can make a polished demo feel seeded.

### 5. Contrast

Some secondary text looks extremely faint. The photograph and screen glare may exaggerate this, but verify the interface directly.

Pay particular attention to:

* Table headers
* Request labels
* Secondary descriptions
* History metadata
* Before values
* Disabled actions
* Status text

The demo video will compress the image further, making weak contrast harder to read.

### 6. Make the manual-review difference visually obvious

The manual-review flow is excellent, but the important changed field should be impossible to miss.

For example:

```text
Amount
$1,850 → $1,851
```

Use a subtle highlighted row or change badge. Do not rely only on small text below the three state cards.

## Recommended two-minute demo sequence - SKIP FOR NOW (will be done later)

### 0:00–0:15 — Establish the problem

Show the CRM briefly:

> “This is a normal B2B SaaS application. Users currently navigate dashboards, invoice tables and edit forms to complete work.”

### 0:15–0:35 — Read and GenUI

Open Oubio and ask:

> “Show pending invoices.”

Show the generated table and metrics.

### 0:35–0:55 — Write action

Ask:

> “Mark the Summit Freight invoice as paid.”

Show the structured receipt with before and after values.

### 0:55–1:10 — History and undo

Open History and show the recorded action and Undo option.

### 1:10–1:30 — Concurrent/manual change

Open the invoice in the CRM and manually change the amount from `$1,850` to `$1,851`.

### 1:30–1:50 — Safe failure

Return to History and click Undo.

Show:

> “Undo requires manual review because the record changed after Oubio’s action.”

Then show the three-state comparison.

### 1:50–2:00 — Positioning

Finish with:

> “Oubio gives existing SaaS products an embedded workspace where users can find information, complete approved actions and safely review or undo changes—without learning every screen in the application.”

