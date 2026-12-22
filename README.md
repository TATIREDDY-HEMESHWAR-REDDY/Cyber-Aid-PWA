# CyberAid

An installable web app (PWA) that helps people in India report cyber fraud, track their complaint and learn to spot scams. A user logs in with a one-time code, describes what happened (or lets OCR read a screenshot of the scam message), and gets a tracking ID straight away.

![Report form with on-device OCR](docs/report.jpg)

## Features

- **Report wizard:** phishing, financial fraud, harassment or other. Money-related reports prompt the user to call the 1930 helpline immediately.
- **Screenshot OCR:** Tesseract.js reads a scam SMS or payment screenshot in the browser and pulls out the amount, phone number and link. The image is never uploaded.
- **Tracking:** each report has a 10-character tracking ID, a status path (Received, FIR filed, Funds frozen / Under investigation, Refunded / Closed) and a timestamped timeline.
- **Learn:** short awareness lessons (phishing, UPI/QR scams, fake customer care, harassment) with simple spaced repetition: the weakest lessons come first.
- **Helpbot:** rule-based answers in English or Hinglish, no login needed.
- **PWA:** installable, with an app shell that loads offline. The helpline number stays visible on every screen.

## Security

- **One-time codes:** generated with `crypto.randomInt`, stored only as an HMAC hash, valid for 5 minutes, single use. Locked after 5 wrong guesses, with a 30-second resend cooldown, and a new code cancels the old one.
- **Encryption at rest:** report details and phone numbers are encrypted with AES-256-GCM before they reach the database.
- **Access control:** only the owner can open a report. Anyone else gets a 404, so tracking IDs can't be probed. The list view never includes the details.
- **Secrets:** `JWT_SECRET`, `PII_SECRET` and `DATABASE_URL` are required at startup. There are no built-in fallback secrets.
- **Hardening:** server-side input validation, Helmet headers, rate limits on the whole API and stricter ones on login.
- **No cached personal data:** the service worker caches only the app shell, never API responses.

The tests in `backend/tests` check these rules.

## Tech stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Zustand, Tesseract.js, vite-plugin-pwa (Workbox)
- **Backend:** Node.js, Express, TypeScript, Prisma, SQLite
- **Tests:** Vitest, Supertest

## Running it

Needs Node 20 or newer.

```bash
npm install                         # installs frontend and backend (npm workspaces)
cp backend/.env.sample backend/.env # then set JWT_SECRET and PII_SECRET
npm run db:migrate -w backend       # creates the SQLite database
npm run dev                         # API on :4000, app on :5173
```

In development the login code is printed in the API console. In production (`NODE_ENV=production`) codes are emailed using the `SMTP_*` settings. SMS needs a paid provider, so phone-number login is dev-only.

`DEMO_STATUS_SIM=true` moves reports through the status path every 20 seconds so the tracking screen can be shown. There is no real police or bank integration.

## Tests

```bash
npm test -w backend
```

21 tests cover OTP login (hashing, expiry, single use, lockout, cooldown), encryption at rest, owner-only access, input validation, the status flow, lessons and the helpbot.

## API

| Method | Endpoint | Auth |
|---|---|---|
| POST | `/auth/request-otp` | Public |
| POST | `/auth/verify` | Public (returns a JWT) |
| POST | `/reports` | Bearer token |
| GET | `/reports/my` | Bearer token |
| GET | `/reports/:trackingId` | Bearer token, owner only |
| GET | `/lessons` · POST `/lessons/mark` | Bearer token |
| POST | `/chatbot/ask` | Public |
