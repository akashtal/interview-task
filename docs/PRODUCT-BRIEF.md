# Event Registration & Payment Portal — Product Brief

Status: Product direction confirmed by the user; mandatory scope only.

Source: Mazel_Web_Developer Task.pdf, three-page practical assessment supplied by the user.

This document describes what will be built and how people will use it. The companion DELIVERY-PLAN.md defines the work order and completion checks. Neither document specifies coding details.

## 1. Purpose

Replace the existing TryPure sample shop with a professional portal for vendors registering for a multi-day exhibition and cultural event. Vendors will provide their personal and business information, upload supporting materials, pay a registration fee in the payment gateway's sandbox, and receive clear registration and payment updates.

Event staff will use a secure administration area to manage registrations, inspect supporting files, review payments and export records.

Success means a vendor can complete the full journey on a phone, understands their current status at every stage, and does not lose their payment confirmation if they close the browser.

## 2. Scope and boundaries

The assessment's mandatory requirements form the baseline scope. Recommended experience improvements are identified separately. Bonus features are excluded from this version.

The new portal replaces the shop's product catalogue, shopping cart and purchase language. Existing local records and credentials must be preserved during the transition; historical shop records must not appear as event registrations.

Only sandbox payments are permitted for this assessment. No actual money will be collected. A live demo means a publicly accessible demonstration, not live payments.

Not currently included: stall allocation, ticket inventory, accommodation, refunds, event attendance scanning, multiple independently managed events, or marketing campaigns. A QR confirmation, if included, does not imply an attendance management system.

## 3. People and their goals

| Person | Goal |
| --- | --- |
| Vendor | Understand the event, submit accurate business details, pay and obtain a reliable confirmation. |
| Administrator | Find registrations, review vendor details and documents, inspect payment status, update registration status and export records. |
| Assessment reviewer | Demonstrate the end-to-end workflow, including failure handling and payment verification after the browser closes. |

## 4. Proposed pages and experiences

### Event introduction

A responsive event page will explain the event, who may register, eligible vendor categories, required information and documents, the registration fee and the steps involved. A clear Register action will lead into the form.

Chosen demonstration content: Mazel North East Trade & Culture Expo, 19–21 March 2027, Guwahati, Assam. Dates and location are explicitly labelled as demonstration details, not an announced event. The registration fee is ₹1. The user also intends ₹1 for any future production version, but this assessment remains sandbox-only. No invented support contact will be published.

### Guided registration

Recommended experience: divide the form into understandable steps with progress indication, helpful labels, inline validation and a final review before payment. Moving between steps should preserve entered details within the active registration journey.

| Section | Required information in the specification |
| --- | --- |
| Applicant | Full name, mobile number, WhatsApp number, email address. |
| Location | State, district and complete business address. |
| Business | Business / organisation name, vendor category, product / business description and number of representatives. |
| Supporting files | Business documents and multiple product images. |

The state dropdown will contain Arunachal Pradesh, Assam, Manipur, Meghalaya, Mizoram, Nagaland, Sikkim and Tripura.

The vendor categories will be Food & Beverages, Clothing & Textiles, Jewellery, Handicrafts & Artifacts, and Other Products.

Mobile and WhatsApp numbers will be separate fields, with a convenient way to indicate they are the same. Invalid or incomplete required information will receive actionable feedback. Representative count must be a positive whole number.

Before uploading, vendors will see accepted file types, maximum sizes and any file-count limits. They will be able to identify and remove an incorrectly selected file. Chosen limits: one business document (PDF, JPEG or PNG, maximum 5 MB) and one to five product images (JPEG or PNG, maximum 5 MB each). All specified fields and uploads are mandatory. These are implementation decisions authorised by the user, not limits prescribed by the PDF.

### Review and payment

Vendors will review their application and the applicable fee before paying. The payment gateway will provide its available payment methods, including those enabled for the sandbox demonstration.

The portal will clearly distinguish payment success, payment pending and payment failure. A closed checkout or interrupted connection must not be labelled as successful payment. A pending payment must be checked before encouraging a further payment attempt.

A unique registration reference will connect the application, payment, notifications and administration record. Receipt of an application is distinct from confirmation of a paid registration. Registration must not be confirmed before payment verification; the user has chosen immediate confirmation after verified payment, without an approval step.

### Registration status and confirmation

Recommended experience: a secure status page where the vendor can see their reference, business name, registration status, payment status and next step. Access must not expose another vendor's details through a guessable reference alone.

When payment is verified, the application will show the confirmed result and trigger the appropriate notifications. Payment must still be recorded if the vendor closes the browser immediately after paying.

If payment fails or remains pending, the page will explain whether to retry or check the status. Retrying must remain connected to the same registration and must not create duplicate confirmed registrations or duplicate payment processing.

### Administrator workspace

Authorised staff will have a secure entry point and a registration list. They will be able to:

- View complete applicant, location and business details.
- Search by applicant name, mobile number or registration ID.
- Filter by state, vendor category and payment status.
- View payment amount, transaction reference, timestamp and status.
- View uploaded business documents and product images securely.
- Export registration records in Excel or CSV format.
- Update registration status within their permitted access, with a record of changes where practical.

Payment status and administrative registration status will remain separate. An administrative decision must not manufacture a successful payment record.

Recommended experience: summary counts, useful empty states and clear confirmation of administrative changes. Advanced reporting and multiple administrator roles are bonus scope.

## 5. Notifications

WhatsApp notifications will use the official Business Platform or an authorised provider. Messages will go to the WhatsApp number provided by the vendor.

| Trigger | Message content |
| --- | --- |
| Application received / registration completed | Registration reference, vendor or business name and the accurate current registration status. Wording must distinguish receipt from paid confirmation. |
| Payment verified as successful | Success confirmation, amount paid, transaction ID and registration reference. |
| Payment failed or pending | Accurate payment status, instructions to retry or check status, and a secure reference to the registration. |

Messages must not contain sensitive payment information. Repeated payment updates must not produce duplicate business actions. A notification delivery problem must not undo a successful registration or payment.

If WhatsApp credentials are unavailable, the assessment permits a documented simulation. That mode must visibly distinguish simulated delivery from a message actually sent and demonstrate templates, triggers and the configuration needed for real delivery.

Recommended safeguards include clear messaging consent, delivery visibility for staff and controlled retries for delivery failures. Existing abandoned-cart promotions are outside the event workflow.

## 6. Visual and content direction

Confirmed direction: minimal corporate Mazel branding. Palette: navy #15344B, teal #087F82, ink #203341, mist #F1F5F7, white #FFFFFF and muted slate #607581. Typography: restrained Georgia display headings with locally hosted Jost for forms and body copy. Layout: spacious event introduction paired with a compact registration summary, followed by a focused step-by-step form. Signature: an eight-state typographic panel that communicates the event’s regional coverage without decorative stock imagery. A reviewed alternative using shop photography was discarded because it does not communicate event registration. All event identity is a proposed demonstration treatment, not a claim to use an official Mazel logo.

The design will cover phone, tablet and desktop layouts. Forms will use visible labels, accessible contrast, keyboard navigation, obvious focus states, readable errors and large enough controls for touch use. Upload, payment and submission actions will provide progress and outcome feedback.

The event identity must replace TryPure branding throughout pages, notifications, payment descriptions and exported documents. Event facts and prices must come from agreed content rather than invented claims.

## 7. Information handling and reliability

- Validate submitted information before accepting it.
- Restrict administrative functions and private files to authorised access.
- Keep provider credentials and secrets out of public pages, exports and documentation.
- Restrict uploads by approved type and size and handle rejected files clearly.
- Keep registration and payment history consistent across retries and repeated gateway notifications.
- Preserve records across application restarts.
- Store payment amount, gateway reference / transaction ID, timestamp and status.
- Provide useful error messages without exposing private information.

## 8. Bonus scope excluded

The PDF lists automatic email confirmation, a downloadable registration / payment receipt, QR-based registration confirmation, administrator roles, automated reports and export filters, and a unique QR code for each registered vendor.

The two QR requirements can be delivered through one unique vendor confirmation QR feature. Basic secure administrator access is mandatory even if advanced roles are excluded. Basic export and the required registration filters are also mandatory; advanced reporting is additional scope.

## 9. Acceptance criteria

1. A vendor can complete the registration journey on mobile, tablet and desktop.
2. Every specified form field and vendor category is present, and all eight states are selectable.
3. Required-field and upload validation prevents invalid submissions and explains corrections.
4. The applicable fee is visible before payment, and only sandbox payments are accepted.
5. Successful payment produces a verified payment record and the appropriate registration status.
6. Closing the browser immediately after payment does not prevent the portal from updating the registration through the gateway webhook.
7. Failed, pending, cancelled and retried payment journeys show accurate next steps without duplicate confirmed registrations or duplicate processing.
8. Required WhatsApp scenarios are demonstrated through actual integration or clearly documented simulation.
9. An authorised administrator can search, filter, inspect, export and update registrations as specified.
10. Unauthorised visitors cannot access administrative functions or private uploaded documents.
11. The handover includes the source, repository access, demonstration, database schema, setup instructions, screenshots and integration demonstrations required by the PDF.

## 10. Confirmed decisions and dependencies

User decisions: agent-selected demonstration content, ₹1 fee for testing and intended future production, minimal corporate Mazel style, immediate confirmation after verified payment, mandatory features only.

Chosen operational rules: all specified fields and uploads are mandatory; one business document and one to five product images; 5 MB per file. Administrators may move paid registrations between Confirmed and Cancelled, with a reason and change history; they cannot mark an unpaid registration Confirmed or alter payment results. No refund is implied by cancellation. WhatsApp notifications will use a clearly labelled simulation unless explicitly enabled with provider configuration. Administrator access uses an operator-configured password, never a published default.

External dependencies: gateway sandbox credentials and webhook reachability; WhatsApp provider access and message template availability if actual delivery is required; email service access if email is selected; and a chosen demonstration environment. Credential values must not be placed in these documents.

## 11. Handover

The finished handover will include complete source code, a GitHub repository link with appropriate access, a live demo URL or working local demonstration, database schema and setup instructions, sandbox payment demonstration, WhatsApp demonstration or documented simulation, screenshots, and a short explanation of the chosen approach and important decisions.

The demonstration guide will cover both normal registration and the browser-closed-after-payment scenario. It will also help the user explain the work and prepare for the assessment's independently performed small modification.
