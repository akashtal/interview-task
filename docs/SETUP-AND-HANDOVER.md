# Setup and Handover

## Application and demonstration content

Mazel North East Trade & Culture Expo is the chosen demonstration event, dated 19–21 March 2027 in Guwahati, Assam. These details and the proposed Mazel wordmark are demonstration design choices, not an official event announcement or supplied brand asset. All pages visibly identify the assessment demonstration.

The mandatory scope includes registration, file uploads, ₹1 sandbox payment, WhatsApp workflow and secure administration. Verified captured payment immediately confirms a registration. Email, downloadable receipts, QR features, multiple administrator roles and automated reports are intentionally excluded.

## Runtime and storage

Use Node.js 26.15 or newer with built-in SQLite support, a continuously running Node application and persistent local storage. SQLite is suitable for this single-instance assessment demonstration. Do not deploy this configuration on ephemeral serverless storage or run separate hosts with unrelated local databases.

`EVENT_DATA_DIR` defaults to `data/event`; it contains `portal.sqlite` and SQLite journal files. Uploaded files are stored privately in the database, not the public web directory. Back up the database using a SQLite-aware backup or while the application is stopped. Restrict filesystem access. The old shop's data and credentials are preserved separately.

Tables are initialised automatically. See `schema.sql` for the schema. Registration details are stored as a structured document in the registrations table; searchable fields are read by the admin listing. This is appropriate for the assessment's small dataset; a large production event would require indexed fields and pagination.

## Local configuration

Copy `.env.example` only if there is no existing `.env.local`. Never overwrite existing secrets accidentally.

| Setting | Purpose |
| --- | --- |
| ADMIN_PASSWORD | Private administrator password, at least 12 characters. There is no public default. |
| EVENT_DATA_DIR | Persistent directory for this portal's SQLite database. |
| EVENT_WHATSAPP_MODE | `simulation` by default; `live` only when the authorised provider is intentionally configured. |
| RAZORPAY_KEY_ID | A Razorpay test key beginning `rzp_test_`. Live keys are rejected. |
| RAZORPAY_KEY_SECRET | Secret paired with the sandbox key. |
| RAZORPAY_WEBHOOK_SECRET | Separate secret for signed gateway webhook events. |
| WA_TOKEN, WA_PHONE_ID, WA_VERSION | Authorised WhatsApp credentials and supported Graph API version, needed only for real WhatsApp sending. |
| WA_LANGUAGE | Exact approved template language, default `en_US`. |
| TRUST_PROXY | Set `true` only when the reverse proxy removes untrusted forwarding headers and supplies the real client address. Otherwise request limits use a shared local bucket. |

Restart after configuration changes. Do not commit `.env.local` or data files. Existing local Razorpay test settings remain in place. A random private administrator password has been added locally; obtain it from `ADMIN_PASSWORD` in that file.

## Payment setup

1. Use the Razorpay test environment and its matching key pair.
2. Enable automatic capture for the test account.
3. For browser-close verification, expose the application through an HTTPS demonstration host or tunnel.
4. Register `https://YOUR-DEMO-HOST/api/razorpay` in the test dashboard with its matching webhook secret.
5. Subscribe to `payment.captured`, `payment.authorized`, `payment.failed` and `order.paid`.
6. Complete a real Razorpay sandbox checkout and demonstrate the resulting registration update.

The amount is fixed at 100 paise on the server. An order belongs to a saved registration. Browser callbacks are signature checked and the payment is fetched from the gateway; signed webhooks can independently update the registration. Amount, currency and order must match. Repeated capture events do not enqueue a second payment confirmation. A late failed event cannot turn a paid registration into a failed one.

`Check payment status` also queries the gateway, so the vendor can recover after a missed browser callback. Pending authorised payments must be reconciled before attempting another payment. Retrying uses the registration's existing gateway order.

The user intends ₹1 for a possible future production version, but this submission deliberately rejects live keys. Enabling actual payments would be separate work beyond this assessment build.

References: [Razorpay Standard Checkout](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps), [Node SQLite documentation](https://nodejs.org/api/sqlite.html).

## WhatsApp workflow

Simulation is the default, including when old shop WhatsApp credentials exist. It creates and processes the same durable notification records, marks them `Simulated`, and displays previews on vendor and administrator pages. No message is sent in this mode.

Real WhatsApp sending requires explicit `EVENT_WHATSAPP_MODE=live`, valid provider configuration and approved body-only templates. Template names and positional parameters are:

| Template | Suggested approved body and parameters |
| --- | --- |
| mazel_received | Application {{1}} received for {{2}}. Status: {{3}}. Return to your saved private registration link to complete the ₹1 test payment. |
| mazel_paid | Registration {{1}} is confirmed for {{2}}. Payment received: INR {{3}}. Transaction: {{4}}. |
| mazel_pending | Payment for registration {{1}} is pending. Return to your saved private registration link and check payment status before retrying. |
| mazel_failed | Payment for registration {{1}} failed. Return to your saved private registration link, check payment status, then retry. |

Templates must be submitted to and approved by the provider with the appropriate category and language. The application sends only after vendor consent. The queue checks every five seconds while the application runs and attempts delivery up to four times. `Accepted by provider` means the provider accepted the request; it does not claim handset delivery. Delivery receipts are not implemented. A network timeout after provider acceptance can cause a duplicate retry; exactly-once external delivery cannot be guaranteed. Stale failed/pending notifications are superseded once payment is recorded.

No old abandoned-cart messages are sent by the new application. No owner marketing or email workflow is part of this scope.

## Administration

Open `/admin` and enter the configured password. Sessions use expiring, HttpOnly, same-site cookies; HTTPS also enables the Secure attribute. Mutating portal actions require the same origin. Login and payment operations are rate limited.

Administrators can search by applicant name, mobile or reference; filter state, category and payment status; inspect the complete application and payment attempts; download private files; export filtered CSV; and update a paid registration between Confirmed and Cancelled with a mandatory reason. Payment status cannot be changed manually. Cancellation does not issue a refund. Every status change is recorded in the activity history.

Exports neutralise spreadsheet-formula prefixes. Uploaded files require an authenticated administrator and are served as downloads with content sniffing disabled. The private vendor status link contains a random access token; only its hash is stored. Anyone given that link can view the registration, so it must be kept private.

## Deployment and limits

Use HTTPS with a persistent single-instance Node host, a request-body limit of 32 MB at the proxy and an appropriately restricted administrator password. The application accepts one document and one to five images, each no larger than 5 MB. It checks allowed types and file signatures. File signature checks do not constitute malware scanning; use only assessment files for the demo. A broader public deployment would need additional upload scanning, account management, operational monitoring and capacity planning.

This handover provides a local demonstration. No repository was published and no external site was deployed as part of this change. Existing repository remotes, if any, remain unchanged. The assessment owner must share the chosen repository with the reviewer and provide either local setup or an accessible demo host.

Existing repository: https://github.com/akashtal/interview-task

The current local rebuild has not been committed or pushed. Repository visibility and reviewer access were not changed.
