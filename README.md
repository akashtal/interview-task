# Mazel event registration portal

Vendor registration with Razorpay, WhatsApp updates and an admin dashboard.

**Stack:** Next.js (React UI and Node API in one project), Supabase PostgreSQL and Supabase Storage.

## Setup
1. Supabase: create a project and run `docs/schema.sql` in the SQL editor.
2. Copy `.env.example` to `.env.local`, fill it in, and create a private `mazel-uploads` Storage bucket.
   - Use the Supabase **service_role** key for `SUPABASE_SERVICE_ROLE_KEY`; a publishable/anon key cannot run server-side admin queries.
   - To use the Supabase Storage API, set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `SUPABASE_STORAGE_BUCKET`.
   - To use Supabase's S3-compatible API, also set `SUPABASE_S3_ENDPOINT`, `SUPABASE_S3_REGION`, `SUPABASE_S3_ACCESS_KEY_ID`, and `SUPABASE_S3_SECRET_ACCESS_KEY`.
3. `npm ci`, then `npm run dev`. Admin is at `/admin`.
4. Razorpay: use a matching Test key pair (`rzp_test_…`) for sandbox or Live key pair (`rzp_live_…`) for production. Configure `SITE_URL/api/razorpay` for `payment.authorized`, `payment.captured`, and `payment.failed`; set its webhook secret in `RAZORPAY_WEBHOOK_SECRET`.

## WhatsApp
In simulation mode messages are saved and shown on screen, not sent. For live mode, get these templates approved:

| Template | Body |
| --- | --- |
| `mazel_received` | Your application is received. ID: {{1}}. Business: {{2}}. Status: {{3}}. |
| `mazel_paid` | Payment successful. Registration {{1}} for {{2}}. Amount: INR {{3}}. Transaction: {{4}}. |
| `mazel_pending` | Payment is pending for registration {{1}}. Check your private status link before retrying. |
| `mazel_failed` | Payment failed for registration {{1}}. Open your private status link to retry. |

## Key decisions
- Payment is confirmed only on the server: signed webhook, signed checkout result, or a Razorpay API check.
- Uploads are private in Supabase Storage. Admins get a signed link that expires in one minute.
- Each message has a unique event key, so repeated webhooks do not send it twice.

## Limits
- Host where request bodies up to 32 MB are allowed (for example Render or Railway). Vercel functions stop at 4.5 MB.
- The admin list shows up to 1000 rows (Supabase default).

## Email and notification delivery

Email is now included using the existing turboSMTP HTTP API. Set `EVENT_EMAIL_MODE=live`, `TURBOSMTP_CONSUMER_KEY`, `TURBOSMTP_CONSUMER_SECRET`, `TURBOSMTP_FROM` (verified sender) and `TURBOSMTP_REGION` (`global` or `eu`). The local configuration enables email for future registration/payment events. Example configuration defaults to simulation. No historical registration emails are automatically resent.

WhatsApp requires `EVENT_WHATSAPP_MODE=live`, `WA_PHONE_ID` (Meta's phone-number ID, not the mobile number), `WA_TOKEN`, `WA_VERSION` and approved templates listed above. Until these are ready, keep WhatsApp in simulation.

For Meta's delivery status callbacks, see [`docs/whatsapp-webhook.md`](docs/whatsapp-webhook.md). It covers the public HTTPS callback URL, `WA_VERIFY_TOKEN`, and subscribing to Meta's `messages` webhook field.

Email and WhatsApp have independent unique event keys in the existing notifications table; no schema migration is required. Email kinds begin with `email_`. Both channels appear in the vendor status and administrator views. Admins can retry Queued, Failed or Configuration required notifications using Retry failed notifications. Refresh the detail view after processing. Superseded payment failures are not sent after payment is verified. Sending runs after the HTTP response; hosting must support Next.js `after` work. Provider acceptance is not proof of inbox/handset delivery. A provider timeout after accepting a message can cause a duplicate on manual retry. A process interrupted while Sending requires operator review before resetting that row; there is no scheduled recovery worker.

Email API reference: https://serversmtp.com/docs/sending/email-api

## ₹1 fee and database units

`event.fee = 100` and database `amount = 100` mean **100 paise = ₹1**, as required by Razorpay. Do not change the stored value to 1; that would represent one paisa. UI and email convert paise to rupees, and CSV exports label the converted value `amount_inr`. Run the read-only queries in `docs/amounts-in-rupees.sql` to see both units in Supabase without modifying payment records.

Validation for this change: TypeScript check, production build, and mocked email API checks for recipient, ₹1 content, simulation and missing credentials. Real email and WhatsApp delivery are not yet verified.
