# BankSaysNo

Paste a suspicious email and BankSaysNo tells you if it is phishing, why, and what to do next. Users sign up, log in and log out with [Clerk](https://clerk.com); scanning needs an account.

## Environment variables

| Name | Where to get it |
| --- | --- |
| `GEMINI_API_KEY` | https://aistudio.google.com/apikey |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clerk dashboard → your app → API keys |
| `CLERK_SECRET_KEY` | Clerk dashboard → your app → API keys |
| `GEMINI_MODEL` (optional) | tried first if set; otherwise starts with `gemini-3.5-flash-lite` |

For local work, put them in `.env.local` (never commit it).

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Deploy (Vercel, free)

1. Sign in to https://vercel.com with GitHub and click **Add New → Project**.
2. Import the `phishguard` repository, set the project name to `banksaysno`, open **Environment Variables**, add the three keys above.
3. Click **Deploy**. Every push to `main` redeploys automatically.
