# WhatsApp webhook setup

Deploy the portal on a public HTTPS URL with a valid certificate. Localhost cannot receive Meta callbacks. For temporary development, use an explicitly configured HTTPS tunnel; keep the app and tunnel running.

Set these server environment values (never commit their contents):

- `WA_VERIFY_TOKEN`: the verification string entered into Meta.
- `WA_APP_SECRET`: the SM Manage Dashboard app secret, not `WA_TOKEN`.
- `WA_PHONE_ID` and `WA_BUSINESS_ACCOUNT_ID`: the sender and account receiving these events.
- `WA_TOKEN`: a valid token for outgoing messages.

In Meta Developers, select SM Manage Dashboard → WhatsApp → Step 2. Production setup → Configure Webhooks:

1. Callback URL: `https://YOUR_PUBLIC_HOST/api/whatsapp`.
2. Verify token: the exact value of `WA_VERIFY_TOKEN` on the deployed server.
3. Click Verify and save, then subscribe to the `messages` field and the intended messaging account.
4. Use Meta's test webhook. Development mode only receives dashboard test webhooks, as indicated by Meta's setup page. Complete Meta's production requirements before expecting production events.

The GET handler returns Meta's challenge only when the verification token matches. POST validates `X-Hub-Signature-256` against the raw payload using `WA_APP_SECRET`. Signed status callbacks update the existing notification row for the configured account and phone number. Unrelated events are acknowledged without storing incoming message content.

Outgoing messages carry an opaque event key and attempt number, so delivery callbacks match the correct notification without a database schema migration. New sends support Sent, Delivered, Read and Failed statuses. Duplicate and out-of-order updates cannot regress Delivered/Read status; receipts from an older retry cannot change a newer attempt. Historical messages without this callback data cannot be correlated.

Never treat a WhatsApp receipt as proof of payment. Razorpay's separate `/api/razorpay` webhook confirms registration.

Reference: https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/create-webhook-endpoint
