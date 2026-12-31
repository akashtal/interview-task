-- Read-only: amount is stored in paise. This displays rupees without changing payment data.
SELECT id, amount AS amount_paise, amount / 100.0 AS amount_inr, payment_status FROM public.registrations;
SELECT id, amount AS amount_paise, amount / 100.0 AS amount_inr, status FROM public.payments;
