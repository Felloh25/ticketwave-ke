# Payments (disabled)

The M-Pesa (Daraja) integration was taken out of the live site until payments
are ready. This folder is outside `app/`, so none of it is served, and it is
excluded from type-checking in `tsconfig.json`.

To bring it back:

1. Move `mpesa.ts` back to `lib/mpesa.ts` and `api/mpesa` back to `app/api/mpesa`.
2. Remove `payments-disabled` from `exclude` in `tsconfig.json`.
3. Before going live, fix these known problems in the old flow:
   - **Price comes from the browser.** `stkpush` trusts `amount` from the request.
     Look up the event price on the server and compute the total there.
   - **Orders are created in the browser.** Create the order on the server
     (like `app/api/orders/route.ts` does for free events), never with
     `payment_status` chosen by the client.
   - **The callback is unauthenticated.** Anyone can POST a fake "paid" result.
     Put a secret token in `MPESA_CALLBACK_URL` (e.g. `?token=...`) and check it,
     and/or confirm the payment with Daraja's STK Query API before marking the
     order completed. Also check the paid amount matches the order total.
   - Send the ticket email (`/api/send-ticket-email` logic) only after the
     payment is confirmed on the server.
