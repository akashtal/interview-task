# Assessment Demonstration Guide

## Before demonstrating

1. Start the portal with `npm run dev`, or use `npm run build` followed by `npm start`.
2. Use only sandbox payment credentials. Confirm the demonstration banner and ₹1 amount.
3. Obtain the administrator password privately from the local configuration.
4. Keep one business document and one to five JPEG/PNG product images ready, each no larger than 5 MB.
5. For the real browser-close payment test, make sure the test gateway webhook can reach the application over HTTPS.

## Vendor journey

1. Open the event page. Explain that dates and location are demonstration content.
2. Select Register your business.
3. Try Continue with missing contact information and show validation.
4. Enter applicant information, separate mobile and WhatsApp numbers and consent.
5. Enter the business information. Show all eight states and the five category choices.
6. Upload one business document and product images. Show the type and size guidance and removal controls.
7. Review the application and ₹1 fee; save the application.
8. Copy the private registration link and keep it private.
9. Complete the Razorpay test checkout. Show verified payment and immediate registration confirmation.
10. Show WhatsApp previews. If simulation is enabled, explicitly state that no real message has been sent.

## Failure and recovery

- Close the checkout without paying. The application remains saved and is not marked paid.
- Demonstrate a test failure and check status before retrying.
- Demonstrate a pending authorised payment; explain that confirmation requires capture.
- Close the browser immediately after a successful sandbox payment. Verify the registration updates through the webhook, then reopen the saved status link.
- Re-send the same test capture webhook and show that confirmation is not duplicated.

## Administrator journey

1. Sign in at `/admin`.
2. Search by applicant name, mobile number and registration reference.
3. Apply state, category and payment-status filters.
4. Open a registration and inspect contact, business and upload details.
5. Download a supporting file and inspect payment attempts and notification outcomes.
6. Export a filtered CSV.
7. Change a paid registration to Cancelled with a reason, then inspect the activity history. Explain that this does not refund the payment.
8. Show that unpaid registrations cannot be manually confirmed.
9. Sign out and show that private records, exports and files require authentication.

## Automated verification

`tests/portal.test.cjs` starts an isolated local server, uses disposable records, exercises the browser flow and checks API access restrictions. Its webhook events are locally signed fixtures, not actual gateway payments. Do not present those tests as proof that the external Razorpay account or public webhook is configured.

Screenshots in `screenshots/` use synthetic application data. They illustrate the desktop event page, mobile layout, registration review, administrator list and registration status.

## Explain the submission

Be prepared to explain the separation between application receipt and paid confirmation, why the server determines payment status, how repeated events are handled, why a private link is sensitive, how administrator access protects uploads, how notification simulation differs from real delivery, and why the old shop data is kept separate.

For the independent modification portion of the assessment, practise making a small label or content change and verifying it locally. Do not treat the submission as a substitute for understanding these decisions.

## Verification record

TypeScript checking and the production build passed. The final build produced no warnings. All 26 local browser/API and recovery/layout checks passed, including complete mobile registration, required-field and upload validation, duplicate submission handling, protected records and files, administrator authentication and logout, search and exports, status history, payment webhook validation, browser-independent capture, repeated-event handling and WhatsApp simulation. Desktop and mobile screenshots were visually reviewed.

The configured Razorpay sandbox credentials also passed a read-only authentication check (HTTP 200). An actual Razorpay sandbox checkout and public webhook reachability have not yet been demonstrated. The automated captured-payment scenarios use local signed fixtures. Real WhatsApp delivery was not enabled. Tablet viewport checks and application-restart recovery also passed against the production build. Actual provider-outage testing remains a manual check. No actual payment is permitted.

The supplementary `tests/recovery.test.cjs` restarts the production application with the last isolated test database and verifies persistence plus tablet layouts. Run it after the main test suite and production build.
