# Security Debt Checklist

This app was an internship-built demo. Before using it with real or private
patient data, an experienced web developer should review production architecture
and address the items below. (Compiled from the original deployment doc plus code
review during the merge.)

## Must fix before non-demo use

- **Cookies are insecure.** In `apps/backend/app/routes/auth.py` the auth cookie
  is set with `httponly=False` and `secure=False`. `httponly=False` lets page JS
  read the JWT (XSS exfiltration risk); `secure=False` sends it over plain HTTP.
  Make these env-driven and set `httponly=True`, `secure=True`, `samesite="lax"`
  (or stricter) in production, behind HTTPS.
- **No HTTPS.** Obtain a TLS certificate for the domain and terminate HTTPS
  (needed before `secure` cookies work).
- **`SECRET_KEY` handling.** It's read from a plaintext file
  (`secrets/SECRET_KEY.txt`). In production, store it in AWS Secrets Manager, fetch
  at runtime, and rotate regularly. Assume the old key was exposed on dev machines.
- **Backend API is publicly exposed.** In the AWS setup the backend port (8000) is
  open to any IP. Restrict the security group to the frontend's IP, or run the
  backend on the private IP and access it via a non-`NEXT_PUBLIC` env var so its
  URL isn't shipped to the browser.
- **Patient-data regulation.** No research has been done on lawful storage of
  patient data. Do not use with private data until this is resolved.

## Should fix

- **No refresh tokens.** JWT lifetime is a hard 180 min (`ACCESS_TOKEN_EXPIRE_MINUTES`
  in `config.py`); users are logged out after 3h regardless of activity. Add
  refresh tokens.
- **MFA on the AWS root account.**
- **CORS.** `apps/backend/app/main.py` has a hardcoded `allow_origins` list mixing
  localhost, old EC2 IPs, and a malformed vercel entry. Clean it up and drive it
  from env per environment.
- **Session file cleanup.** Users who don't log out leave processed files on disk;
  auto-delete on session expiry / window close.

## Notes

- `.gitignore` already excludes `secrets/`, `*.pem`, models, and
  `temporary_files/`. Never commit real secret values (the committed
  `secrets/*.example` files hold placeholders only).
- The frontend enforces auth client-side (`api/auth/me` on mount) and
  `src/middleware.ts` is currently a no-op pass-through. Consider real edge auth.
