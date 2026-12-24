# Email subscribers — setup

Subscribing already works with no setup: a visitor types an email in the
website footer, presses Subscribe, and it is saved in MySQL. See the list in
the admin panel under **Subscribers**. The tables are created automatically;
there is no SQL to run and no new npm package.

Only **sending** notification emails needs one email service account
(Brevo or Resend — pick one). Until the lines below are filled in, the admin
panel says sending is not set up and the send button stays off.

Once an email service is set up, a new subscriber also gets one automatic
**welcome email** straight after subscribing (someone who unsubscribed and
subscribes again gets it again; subscribing twice while already subscribed
does not). If no service is set up yet, or the welcome email fails, the
subscription is still saved as normal — only the welcome email is skipped.
Automatic update emails: when you add a new project, add a new job, or make
an announcement Active, every active subscriber is emailed automatically
(and people who tapped Allow also get a phone/PC banner). Each form has a
"Notify subscribers" checkbox, on by default — untick it to stay quiet.
Editing the same item never emails twice. If no email service is set up yet,
the update is saved in the notification log as queued and only the banner
goes out; after you add Brevo/Resend below, save/activate that item once
more and the queued email is sent (the banner is not repeated).

## Option A: Brevo

1. Make a free account at brevo.com.
2. In Brevo, verify your sender email address (or your domain). Emails can
   only be sent from a verified sender.
3. In Brevo: Settings → SMTP & API → create an API key.
4. Add these lines to `.env` (next to `server.js`), with your real values:

       EMAIL_PROVIDER=brevo
       EMAIL_FROM=you@your-domain.com
       EMAIL_FROM_NAME=Stacklivo Solution
       BREVO_API_KEY=
       SITE_URL=https://your-domain.com

   Put the Brevo API key after `BREVO_API_KEY=`. `EMAIL_FROM` must be the
   verified sender. `SITE_URL` is your live website address (used for the
   unsubscribe link in every email).

## Option B: Resend

1. Make a free account at resend.com.
2. In Resend, add and verify your domain (it shows DNS records to add).
3. In Resend: API Keys → create an API key.
4. Add these lines to `.env`, with your real values:

       EMAIL_PROVIDER=resend
       EMAIL_FROM=you@your-domain.com
       EMAIL_FROM_NAME=Stacklivo Solution
       RESEND_API_KEY=
       SITE_URL=https://your-domain.com

   Put the Resend API key after `RESEND_API_KEY=`. `EMAIL_FROM` must be on
   the verified domain.

## After filling .env

1. Restart the server (`Ctrl+C`, then `npm start`). On live hosting, add the
   same variables in the hosting dashboard and redeploy.
2. Open the admin panel → Subscribers. The warning should be gone.
3. Subscribe with your own email first — the welcome email should arrive —
   then send yourself a test notification before emailing everyone.

## Notes

- Never share the API key or commit `.env` anywhere.
- Free plans have daily email limits, so a big list may need a paid plan.
- Every active subscriber gets every notification. Each email carries a
  personal unsubscribe link; unsubscribed people are never emailed again
  unless they subscribe again themselves.
- Only email people who subscribed on the website. Do not add bought or
  copied email lists — that gets the sending account blocked.

## Phone / PC banner notifications (push)

These need **no extra account and no keys from you**. The server makes its
own VAPID keys once and keeps them in MySQL. Flow: a visitor subscribes with
their email, taps **Enable notifications**, then taps **Allow** in the
browser. From then on, every notification you send from the admin panel also
shows as a banner on top of their phone or PC. The admin panel shows how many
notification devices there are, and banner notifications work even before
Brevo/Resend is set up.

Honest limits — nobody can get around these:

- Only people who tap **Allow** get banners. If they tap Block, or turn
  notifications off in their phone/browser settings, no banner can be shown.
- The website must be **live on HTTPS**. On your own PC, `localhost` works
  for testing; a phone opening your PC's local address will not.
- **iPhone/iPad:** Safari only allows this after the person adds the website
  to their home screen and opens it from there (iOS 16.4 or newer). Android
  Chrome and desktop Chrome/Edge/Firefox work straight from the website.
- Unsubscribing from an email also stops that person's banners.
- Optional: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT` in
  `.env` override the automatic keys. Normally leave them out — changing
  keys later breaks devices that already turned notifications on.
