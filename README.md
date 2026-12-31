# Mazel event registration portal

Vendor registration with Razorpay (test mode), WhatsApp updates and an admin dashboard.

**Stack:** Next.js (React UI and Node API in one project), Supabase PostgreSQL and Supabase Storage.

## Setup
1. Supabase: create a project and run `docs/schema.sql` in the SQL editor.
2. Copy `.env.example` to `.env.local`, fill it in, and create a private `mazel-uploads` Storage bucket.
   - Use the Supabase **service_role** key for `SUPABASE_SERVICE_ROLE_KEY`; a publishable/anon key cannot run server-side admin queries.
   - To use the Supabase Storage API, set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `SUPABASE_STORAGE_BUCKET`.
   - To use Supabase's S3-compatible API, also set `SUPABASE_S3_ENDPOINT`, `SUPABASE_S3_REGION`, `SUPABASE_S3_ACCESS_KEY_ID`, and `SUPABASE_S3_SECRET_ACCESS_KEY`.
3. `npm ci`, then `npm run dev`. Admin is at `/admin`.
4. Razorpay (test mode): add a webhook to `SITE_URL/api/razorpay` with events `payment.authorized`, `payment.captured`, `payment.failed`. Use the same secret as `RAZORPAY_WEBHOOK_SECRET`.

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
