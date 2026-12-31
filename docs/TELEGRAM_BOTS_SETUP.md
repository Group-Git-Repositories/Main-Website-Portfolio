# ROHA Dev — Telegram Bots Setup Guide

Your portfolio now includes **two serverless Telegram bots** powered directly by your Next.js + Vercel Blob deployment (single source of truth with the website):

1. **Private Admin Bot** (`/api/telegram/admin`)
   - Locked to team members listed in `TELEGRAM_ADMIN_IDS` (comma-separated numeric IDs)
   - Commands: `/prices`, `/edit`, `/pkgs`, `/export`, `/log`
   - Update any of the 12 modular items with **Before → After preview + Confirm/Cancel**
   - Toggle items ON/OFF per package & update QR stand quantities
   - Show / hide package prices live on the website (`PricingMatrix`)
   - Export a fresh styled **`.xlsx` workbook** directly in Telegram (`/export`)

2. **Public Client Bot** (`/api/telegram/public`)
   - Bilingual **English + አማርኛ** selector on `/start`
   - Displays all 3 packages with **live calculated prices** from Vercel Blob
   - Interactive **`Customize / Remove Items`** builder (live total recalculation)
   - **`Order This Package`** saves the lead straight into `/admin/inquiries`
   - Direct contact button to `@ROHAD_59`

---

## Step 1: Create Both Bots in Telegram
1. Open **`@BotFather`** on Telegram.
2. Send `/newbot` → create the **Private Admin Bot** (e.g. `ROHA Dev Pricing Admin`) → copy its token.
3. Send `/newbot` again → create the **Public Client Bot** (e.g. `ROHA Dev Packages`) → copy its token.

## Step 2: Get Your Team's Numeric Telegram User IDs
1. Each team member opens **`@userinfobot`** on Telegram and copies their numeric `Id` (e.g. `123456789`).
2. Join them with commas (no spaces): `123456789,987654321`.

> **Tip:** If someone messages the Private Admin Bot without being listed, the bot replies with their exact numeric ID so you can add them easily.

## Step 3: Add Environment Variables in Vercel
In **Vercel → Project Settings → Environment Variables** (checked for **Production**):

| Variable | Example / Description |
| :--- | :--- |
| `TELEGRAM_ADMIN_BOT_TOKEN` | Token from `@BotFather` for the private admin bot |
| `TELEGRAM_PUBLIC_BOT_TOKEN` | Token from `@BotFather` for the public client bot |
| `TELEGRAM_ADMIN_IDS` | `123456789,987654321` |
| `TELEGRAM_WEBHOOK_SECRET` | Any random secret string (letters/numbers/`-`/`_`, 24+ chars) |
| `NEXT_PUBLIC_SITE_URL` | Your live Vercel or custom domain (e.g. `https://your-domain.vercel.app`) |

Then **redeploy** your Vercel project so the new env vars are live.

## Step 4: Activate Webhooks (One-Click)
After deploying, open this URL once in your browser:

```text
https://<your-live-domain>/api/telegram/setup?secret=<your-TELEGRAM_WEBHOOK_SECRET>
```

You should see `"ok": true` with both `adminWebhook` and `publicWebhook` registered plus slash command menus set!

## Step 5: Test Both Bots
- Open the **Private Admin Bot** → send `/prices` → tap **`Edit Item Price`** or **`Export Excel`**.
- Open the **Public Client Bot** → send `/start` → test **English** & **አማርኛ**, **`Customize / Remove Items`**, and **`Order This Package`**.
