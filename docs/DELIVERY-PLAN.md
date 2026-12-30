# Event Portal — Delivery Plan and Task Checklist

Status: Mandatory implementation complete; 26 local browser/API and recovery/layout checks and production build passed. External sandbox checkout and public webhook demonstration remain pending.

Read PRODUCT-BRIEF.md for the agreed purpose, proposed user experience and acceptance criteria. This plan follows the user's requested order: documentation first, then a specific task plan, then implementation. Pending answers will be incorporated before dependent implementation work begins. No separate approval ceremony is required.

## Phase 1 — Establish the product baseline

- [x] Review all three pages of the assessment PDF.
- [x] Compare the current shop with the required event portal.
- [x] Document mandatory requirements, proposed experiences, bonus scope and exclusions.
- [x] Ask initial questions about event content, fee, design, confirmation rules and bonus scope.
- [x] Incorporate the user's answers into the product brief.
- [x] Record unresolved content as explicit placeholders or decisions.
- [x] Define required versus optional fields, document requirements and upload limits.
- [x] Define registration statuses and which changes administrators may make.

Completion check: the product brief gives a consistent description of what vendors and administrators can do, and no unresolved decision is silently presented as an agreed requirement.

## Phase 2 — Design the complete experience

- [x] Establish the event visual identity, typography, colours and imagery direction.
- [x] Design the event introduction and registration entry point.
- [x] Organise applicant, location, business and upload steps.
- [x] Design the application review and fee summary.
- [x] Design payment success, pending, failure, cancellation and retry experiences.
- [x] Design the secure registration status and confirmation experience.
- [x] Design administrator sign-in, registration list and registration detail views.
- [x] Define search, filter, export and status-change interactions.
- [x] Write notification text for each required registration and payment outcome.
- [x] Include mobile layouts, keyboard access, loading states, empty states and error messages.

Completion check: the complete journey and its exception states are accounted for before individual screens are treated as finished.

## Phase 3 — Build the registration foundation

- [x] Preserve existing shop data and configuration before replacing the experience.
- [x] Establish persistent event registration records separate from historical shop leads.
- [x] Replace shop branding and navigation with event content.
- [x] Build all specified form fields and choices.
- [x] Add clear validation and step-to-step data preservation.
- [x] Add restricted document and multiple-image uploads.
- [x] Add application review and fee display.
- [x] Issue unique references and provide secure access to registration status.
- [x] Prevent duplicate submission from creating duplicate registration records.

Completion check: a valid vendor application can be saved, retrieved securely and reviewed, while invalid information and unsupported uploads are rejected clearly.

## Phase 4 — Complete the sandbox payment journey

- [x] Connect the selected payment gateway in sandbox mode.
- [x] Keep the fee consistent between the review page and payment request.
- [x] Associate payment attempts with the correct registration.
- [x] Verify payment outcomes on the server before confirming registration.
- [x] Handle gateway webhooks independently of the vendor's browser.
- [x] Record amount, transaction reference, timestamp and payment status.
- [x] Implement success, pending, failure and safe retry behaviour.
- [x] Prevent repeated payment events from causing duplicate processing.
- [x] Apply the agreed confirmation / administrator approval rule.
- [ ] Demonstrate actual sandbox payment completion after the vendor closes the browser. Local signed-webhook fixture verification passed; public gateway demonstration remains pending.

Completion check: every payment state is truthful, no actual payment is collected, and the browser-close acceptance scenario passes.

## Phase 5 — Add notifications

- [x] Establish WhatsApp integration or clearly labelled simulation mode.
- [x] Add application receipt / registration completion messages with accurate status.
- [x] Add verified payment confirmation with amount and references.
- [x] Add payment failure / pending messages with safe next steps.
- [x] Record delivery outcomes and handle retryable delivery failures.
- [x] Ensure repeated payment events do not generate duplicate business notifications.
- [x] Document actual delivery requirements and any simulation limitations.

Completion check: every required notification scenario can be demonstrated, and a delivery failure does not change a valid payment result.

## Phase 6 — Build administration

- [x] Add secure administrator access and sign-out.
- [x] Show registered vendors and complete application details.
- [x] Add search by applicant name, mobile number and registration reference.
- [x] Add state, category and payment-status filters.
- [x] Show transaction details and registration status separately.
- [x] Allow authorised viewing of uploaded documents and product images.
- [x] Add registration export in Excel or CSV format.
- [x] Add permitted registration status changes and a practical change history.
- [x] Verify access restrictions for pages, exports, files and administrative actions.

Completion check: an administrator can perform every mandatory management task, while an unauthorised visitor cannot access private data or change registrations.

## Phase 7 — Deliver selected bonus features

Not scheduled: the user selected mandatory requirements only. All tasks in this phase are excluded from the current delivery.

- [ ] Automatic email confirmation, if selected.
- [ ] Downloadable registration / payment receipt, if selected.
- [ ] Unique vendor QR confirmation, if selected, without exposing private data.
- [ ] Multiple administrator roles and access rules, if selected.
- [ ] Automated reports and enhanced export filtering, if selected.

Completion check: selected extras work across the relevant registration states and are represented accurately in the demonstration.

## Phase 8 — Validate the complete portal

- [ ] Complete an actual Razorpay sandbox checkout end to end. Local registration and signed payment-fixture tests passed; provider credentials authenticated successfully.
- [x] Test missing information, invalid contact details and invalid representative counts.
- [x] Test disallowed, oversized and multiple file uploads.
- [x] Test payment cancellation, failure, pending status and retries.
- [x] Test repeated submission and repeated gateway notifications.
- [x] Test closing the browser immediately after successful payment.
- [ ] Demonstrate actual provider outages and WhatsApp delivery retries. Simulation has passed; live provider delivery was not enabled.
- [x] Test administrator search, filters, exports, file viewing and status changes.
- [x] Test unauthorised access to private records and actions.
- [x] Verify recovery through an application restart. A fresh production server recovered the saved registration and verified payment from the isolated database.
- [x] Complete phone, tablet and desktop visual review. Viewport checks, form validation and modal Escape behaviour passed.
- [x] Remove leftover shop wording, misleading demo claims and unfinished interface states.

Completion check: the product brief's acceptance criteria pass, with any external integration limitation explicitly documented.

## Phase 9 — Prepare the assessment handover

- [x] Update the project introduction and setup guide for the event portal.
- [x] Include database schema and setup instructions.
- [x] Document required configuration without including secret values.
- [x] Prepare a working local demo or public demonstration deployment.
- [ ] Confirm reviewer access to the existing repository. Complete source code is available locally; no changes have been pushed.
- [x] Capture screenshots of the finished vendor and administrator experiences.
- [x] Write a walkthrough for payment success, failure, pending and browser-close cases.
- [x] Document WhatsApp integration or the notification simulation.
- [x] Explain the chosen approach, key decisions and any remaining limitations.
- [x] Prepare notes that help the user explain and modify their submission independently.

Completion check: another person can set up or access the portal, run the required demonstrations and understand which capabilities are real integrations versus simulations.

## Work order and dependencies

The mandatory path is product decisions → experience design → registration → payments → notifications → administration → full validation → handover. Selected bonus features follow the mandatory foundation and are included in final validation.

Work may advance on independent items when credentials or content are pending, but dependent work must not silently invent answers. A WhatsApp simulation is an explicitly permitted fallback; a pretend successful payment is not a replacement for the required gateway sandbox demonstration.

## Progress reporting

Update this checklist as tasks are completed. Report outcomes, remaining decisions and material blockers. Do not mark an integration complete solely because its interface exists; it must meet its demonstration and acceptance checks.

## Verification outcome

- TypeScript check: passed.
- Production build: passed without warnings.
- Automated local checks: 26 passed, covering registration, validation, rejected uploads, private access, duplicate submission, webhook signatures and amounts, failed/pending/captured states, duplicate events, browser-independent confirmation, admin workflows, mobile layout, CSV export, logout and notification simulation.
- Razorpay sandbox credential authentication: HTTP 200 from a read-only provider request.
- Actual gateway checkout and public webhook reachability: not yet demonstrated.
- WhatsApp delivery: simulation only; no real messages sent.

See DEMONSTRATION.md for the evidence and remaining external checks.
