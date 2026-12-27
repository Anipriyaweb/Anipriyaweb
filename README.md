# Anipriya Web Solutions — Vercel Upload Guide

Everything is already connected so customer inquiries from `index.html` save to a free cloud database and appear inside `admin.html` from any phone or laptop.

## Step 1: Upload This Folder to Vercel
1. Create a free account at [github.com](https://github.com) and create a new **private** repository (for example, `anipriya-website`).
2. Upload all files from this folder directly into the repository root (`index.html`, `admin.html`, `vercel.json`, `package.json`, and the `api/` folder).
3. Go to [vercel.com](https://vercel.com), sign in with GitHub, click **Add New → Project**, select your repository, and click **Deploy**.
   - Leave Build Command empty and Output Directory empty (Vercel automatically serves `index.html`, `admin.html`, and runs `api/` as serverless functions).

## Step 2: Connect Free Upstash Redis Database (Takes 1 Minute)
1. Inside your Vercel project dashboard, open the **Storage** tab.
2. Click **Create Database** (or **Browse Marketplace**) → choose **Upstash for Redis** → select the **Free** plan.
3. Click **Connect to Project** and choose your `anipriya-website` project.
   - Vercel automatically adds `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` (or `KV_REST_API_URL` and `KV_REST_API_TOKEN`) to your project.

## Step 3: Set Your Admin Passcode
You have two easy options:
- **Option A (Recommended):** In Vercel → **Settings → Environment Variables**, add `ADMIN_PASSCODE` with a strong passcode (at least 6 characters).
- **Option B (First-Run Setup):** Skip adding `ADMIN_PASSCODE`, redeploy once, then open `https://your-site.vercel.app/admin.html` and create your passcode directly on the screen. Once created, setup locks permanently.

## Step 4: Redeploy & Share on WhatsApp
1. In Vercel → **Deployments**, click the `⋯` menu on the latest deployment → **Redeploy** so the new database variables take effect.
2. Share your main link (`https://your-site.vercel.app`) with customers on WhatsApp.
3. Bookmark your admin link (`https://your-site.vercel.app/admin.html`) on your phone or laptop to view inquiries, update live pricing/banners, and generate multi-currency invoices & quotations.
