## Getting started

Make sure you have **Node.js 22.23.4 or higher** on a supported even LTS release (Astro does not support odd Node.js releases).

Install the locked dependencies cleanly with:

```bash
npm ci
```

### 1. Start a local PocketBase test project

1. Start a clean local PocketBase instance for practice (default URL: `http://127.0.0.1:8090`).
2. Open the Admin UI at `http://127.0.0.1:8090/_/` and create a local superuser account.
3. Go to **Settings -> Import collections** and import the checkpoint schema JSON from the course that matches the stage/branch you are running.

### 2. Configure `.env`

Create a local `.env` file in the project root (never commit `.env` or any real secrets to Git):

```env
POCKETBASE_URL=http://127.0.0.1:8090
```

#### From Stage 3 (Authentication and Turnstile)

Configure SMTP in your local PocketBase settings (for example with Mailtrap) if you want to test email verification and password reset links.

Create a Cloudflare Turnstile widget with `localhost` in its Hostnames list and add its keys to `.env`:

```env
TURNSTILE_SITE_KEY=your_turnstile_site_key
TURNSTILE_SITE_SECRET=your_turnstile_site_secret
```

#### From Stage 5 (Teams, Stripe, and PocketBase service account)

1. In your local PocketBase Admin UI, open the locked `course_service` auth collection and manually create one dedicated service record (for example `service@secretplan.local` with a strong random password). Add its credentials to `.env`:

```env
PB_SERVICE_EMAIL=service@secretplan.local
PB_SERVICE_PASSWORD=your_strong_random_password
```

2. Create a clean **Stripe Sandbox** (leave your live account defaults and account-wide settings untouched), create a recurring subscription product, and copy its test keys and price ID (`price_*`) into `.env`:

```env
STRIPE_PUBLIC_KEY=pk_test_...
STRIPE_SECRET_KEY=sk_test_...
STRIPE_PRICE_ID=price_...
```

3. Forward subscription webhooks to your local server with the Stripe CLI (in a separate terminal window) and copy the printed signing secret into `STRIPE_WEBHOOK_SECRET`:

```bash
stripe listen --events customer.subscription.created,customer.subscription.updated,customer.subscription.deleted --forward-to localhost:4321/app/api/stripe/webhook
```

```env
STRIPE_WEBHOOK_SECRET=whsec_...
```

### 3. Run and build

Start the local development server:

```bash
npm run dev
```

Verify a production build:

```bash
npm run build
```
