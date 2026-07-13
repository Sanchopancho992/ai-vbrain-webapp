# Deploying the MRI frontend to Vercel (demo, frontend-only)

You can deploy just the Next.js frontend (`apps/frontend`) to Vercel as a public
**demo**. With no backend deployed, the app runs in **DEMO mode**: the bundled
real brain (`public/samples/brain_t1.nii.gz`) shows in every viewer (MPR + 3D),
and the UI is fully browsable - only upload/predict (which need the FastAPI +
Celery + TF backend) are disabled. This is ideal for linking from the portfolio.

## Steps

1. Push the monorepo (`ai-vbrain-webapp`) to GitHub.
2. Vercel -> **Add New -> Project** -> import the repo.
3. **Set Root Directory = `apps/frontend`** (Vercel -> Project Settings ->
   General -> Root Directory). This is the one required setting - Vercel then
   builds only the Next app. Framework auto-detects as Next.js.
4. Environment variables (Project Settings -> Environment Variables):
   - Leave `NEXT_PUBLIC_DOMAIN` unset (or point it at a future deployed backend).
     Unset -> the app can't reach a backend -> it enters demo mode automatically.
5. Deploy. Copy the resulting URL and set it as `NEXT_PUBLIC_APP_URL` in the
   **portfolio** project so its "Launch AI-vBrain" buttons open this deployment.

## Going full-stack later (when funding / a backend host is available)

Vercel hosts the frontend only. The backend (FastAPI + Celery + Redis +
TensorFlow-Serving + Postgres) needs a container host (AWS EC2 GPU, Fly.io, a
VPS, etc.) - see [deployment-aws.md](deployment-aws.md). Once the backend is
reachable over HTTPS, set `NEXT_PUBLIC_DOMAIN` on the Vercel frontend to that
URL and the full upload -> process -> predict -> view flow works in production.

## Gotchas

- The frontend build already succeeds standalone (`npm run build` in
  `apps/frontend`) - verified. The `@icr/polyseg-wasm` stub and the shared
  rendering engine both work in the Vercel build.
- Cornerstone is WebGL/worker heavy; Vercel's static hosting serves it fine (it's
  all client-side). No serverless function config needed.
