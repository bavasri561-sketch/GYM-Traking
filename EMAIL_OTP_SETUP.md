# PulseGym — real email OTP setup

The new registration flow requires an email address; phone is optional.
Member/trainer accounts already active can still sign in with their existing
email or phone. New or previously pending accounts require email activation.
A pending phone-only account requires an administrator-assisted email update;
this release does not send SMS.

## 1. Configure Resend

1. Create an account at https://resend.com.
2. Open Domains and verify a sending domain you own using the DNS records shown.
3. Create a sending API key. Use a sender on your verified domain, for example
   `PulseGym <no-reply@your-verified-domain.com>`.
4. The provider's default test sender may be limited to the account owner's
   address. Verify your domain for normal public-member delivery.

See https://resend.com/docs/api-reference/emails/send-email and
https://resend.com/docs/dashboard/domains/introduction .

## 2. Local backend

Retain your current private server/.env and database. This ZIP intentionally
does not include a real .env file. For a new installation:

```powershell
cd server
Copy-Item .env.example .env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Set the values below in server/.env (replace illustrative placeholders):

```dotenv
RESEND_API_KEY=YOUR_ACTUAL_RESEND_KEY
OTP_FROM_EMAIL="PulseGym <no-reply@your-verified-domain.com>"
OTP_SECRET=YOUR_GENERATED_DISTINCT_RANDOM_SECRET
```

Generate a different strong JWT_SECRET and set private ADMIN_EMAIL and
ADMIN_PASSWORD values as well, especially for public deployment. Do not use
the previous default admin credentials or JWT signing secret publicly.
Do not commit .env or share these values. If they were committed previously,
remove the tracked file and rotate exposed secrets/credentials.

```powershell
npm install
npm run dev
```

Start the client in a separate terminal with npm install and npm run dev. If
your current Vercel/Windows dependency versions are already working, keep
your existing client package.json and package-lock.json. No new dependencies
are required for this OTP update.

## 3. Vercel deployment

Host the Node/Express backend with persistent storage for its SQLite data
directory (server/data). Do not rely on a Vercel serverless function's local
filesystem for persistent SQLite data. Configure RESEND_API_KEY,
OTP_FROM_EMAIL, OTP_SECRET and other secrets on the BACKEND hosting service,
then deploy/restart it. Do not prefix these secrets with VITE_.

The Vercel frontend project uses Root Directory client, Vite, npm run build,
and output dist. Set the public environment variable:

```
VITE_API_BASE=https://YOUR-DEPLOYED-BACKEND-HOST/api
```

Push the updated source files, save the frontend environment variable and
redeploy. Confirm the backend's / health route responds first. Visit the
production frontend and register using a real email inbox. Check spam if
necessary. Confirm the sender domain and delivery status in Resend if mail
does not arrive. Actual delivery depends on correct provider credentials,
sender verification, backend networking, provider limits and inbox filtering.

## 4. Verification workflow

- Registration creates a pending account and sends an email containing a
  cryptographically random six-digit code.
- The code expires after 15 minutes, has at most five incorrect attempts, and
  can be used once. Resend requires an activation ticket and replaces the
  prior code. There is a 60-second cooldown and at most five sends per account
  in a one-hour window.
- Sign in with the account's password to recover a pending verification
  session after closing the page. After successful email verification,
  sign in normally.
- Provider failure keeps the account pending and clearly allows a resend
  after the cooldown. The OTP itself is never logged, returned to the browser,
  or stored in notification messages. Only an HMAC digest is stored.
- The secure OTP table is created automatically on startup. A one-time
  migration removes obsolete plaintext OTPs and old OTP-only notifications.
  The supplied SQLite file and all ordinary account, fitness, membership
  and appointment data are unchanged.
- Protect public registrations with host-level IP/bot rate limiting as well;
  the application includes per-account limits but not a CAPTCHA or distributed
  IP limiter.

## 5. Tests and limits

Run in server: `node --test tests/*.test.js`.
Run in client: `node --test tests/*.test.js`.

21 server and 6 frontend tests passed. Real HTTP route integration was
tested using a separate SQLite copy and a mocked Resend endpoint, including
configuration failure, registration, expiry, resend, pending login,
provider rejection, account activation and successful normal login.
React JSX transpilation and server-rendered screens were verified.
Actual email inbox delivery cannot be verified before you provide private
provider configuration on your backend. Windows browser/production build
and deployed-host testing were not performed.
