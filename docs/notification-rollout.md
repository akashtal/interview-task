# Notification rollout

Implemented: independent user/owner email and WhatsApp queues; secure 90-day registration links; paid PDF receipts; owner messages on application received and verified payment. Amounts stay in paise in the database: 100 = INR 1.00.

## Production settings
- SITE_URL=https://mazel-task.vercel.app
- EVENT_EMAIL_MODE=live (missing mode now reports Configuration required)
- TURBOSMTP_CONSUMER_KEY, TURBOSMTP_CONSUMER_SECRET, TURBOSMTP_FROM, TURBOSMTP_REGION: verified sender and HTTP API Sending permission required.
- OWNER_EMAIL: organiser recipient, already configured locally.
- OWNER_WHATSAPP=917669068637
- WA_BUSINESS_NUMBER=919365339460 (actual sender number; distinct from WA_PHONE_ID)
- WA_PHONE_ID=1518833991314164
- WA_BUSINESS_ACCOUNT_ID=1948471276318266 (Testing Info)
- WA_LANGUAGE=en
- NOTIFICATION_LINK_SECRET: copy the newly generated local secret to Vercel securely. Keep stable. Rotating it invalidates all notification links. Never expose as NEXT_PUBLIC.
- WA_TEMPLATE_VERSION=v2 ONLY after all six templates below are approved. Until then existing user templates remain in use; owner WhatsApp stays Configuration required. Email upgrades work independently.

No schema migration needed. Redeploy after changing Vercel settings. Local env changes do not change Vercel.

## Meta templates
Create new Utility templates in Testing Info using named variables and English (en), preserving current approved templates during review. Names must match exactly.

### mazel_received_v2
Thank you for registering with Mazel. Your application {{registration_id}} for {{business_name}} has been received. Current status: {{status}}. Please complete payment to confirm your registration. Select Visit to view your details and payment status.

### mazel_paid_v2
Your Mazel registration is confirmed. Registration ID: {{registration_id}}. Business: {{business_name}}. Amount paid: INR {{amount}}. Payment reference: {{payment_id}}. Your payment receipt is attached. Select Visit to view your registration.
Header: Document (upload a fictional sample PDF for approval, never a real customer's receipt).

### mazel_pending_v2
Payment for Mazel registration {{registration_id}} is awaiting confirmation. Select Visit to check the latest payment status before making another payment.

### mazel_failed_v2
Payment for Mazel registration {{registration_id}} was unsuccessful. Your application is saved. Select Visit to review the payment status and retry.

All four user templates: URL button labelled Visit; dynamic URL https://mazel-task.vercel.app/status#{{1}}. The application supplies registration ID plus a signed access token as the suffix. Use a fictional suffix for the review sample. If Meta's template editor does not accept a dynamic fragment URL, do not enable v2; adjust the app and approved button URL together.

### mazel_owner_received_v2
A new Mazel application has been received. Registration ID: {{registration_id}}. Business: {{business_name}}. Current status: {{status}}. Open the organiser dashboard to review the application.

### mazel_owner_paid_v2
A Mazel registration is confirmed following verified payment. Registration ID: {{registration_id}}. Business: {{business_name}}. Amount paid: INR {{amount}}. Payment reference: {{payment_id}}. The payment receipt is attached.
Header: Document.

Both owner templates: static URL button labelled View registrations pointing to https://mazel-task.vercel.app/admin. Owner must sign in. Owner messages never include vendor access tokens.

## Verification and limits
1. Deploy and check new registration creates four rows: user WhatsApp, user email, owner WhatsApp, owner email. Owner messages use a separate event key.
2. Perform a sandbox payment; verify the received PDF contains the same registration, business, amount and payment reference as the verified database record.
3. Verify Visit opens the correct registration in a fresh browser. Receipt links cannot authorize portal actions. Tampered/expired links must fail.
4. Close the browser after payment and verify the existing Razorpay webhook confirms payment and enqueues paid notifications.
5. Accepted by provider is not proof of delivery. WhatsApp delivery callbacks update user and owner rows. Email currently tracks API acceptance only; inspect turboSMTP delivery logs for bounces or spam placement.
6. Admin Retry failed notifications retries queued, failed and configuration-required rows. It does not replay historical Simulated rows or create owner rows for historical registrations. No bulk replay was performed.

Server after() callbacks run independently of the browser within hosting duration limits. Queue persistence plus manual retries do not guarantee automatic recovery after a server interruption; there is no scheduled queue worker yet. An uncertain provider timeout can duplicate a message on manual retry.

PDF is a payment receipt, not a GST tax invoice. It contains no invented GST registration or tax breakdown. Standard PDF fonts currently replace unsupported non-Latin characters with '?'; full original business text remains in email and WhatsApp. Add a licensed Unicode font before supporting non-Latin receipt names.

Official references: https://developers.facebook.com/docs/graph-api/reference/whats-app-business-hsm and https://serversmtp.com/docs/sending/email-api
