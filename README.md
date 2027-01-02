# MARK 07 — React PWA
Private personal workspace UI backed by Salesforce OAuth + Apex and an owner-verified Cloudflare Worker for Groq. GitHub Pages hosts public static assets; authentication protects the backend, not the source code.
- Node 24: `npm ci`, `node --test tests/*.test.mjs`, `npm run build`.
- Local development: HTTPS localhost certificates in ignored `certs/`, local variables in ignored `.env.local`, then `npm run dev`.
- GitHub Actions deploys on main; configure VITE_SF_DOMAIN, VITE_SF_CLIENT_ID, VITE_SUPERINTELLIGENCE_URL and VITE_CONTROL_PANEL_URL. These are public build-time values; never put confidential keys in VITE_*.
- Use the existing Worker; run `npx wrangler deploy` from worker after checking configuration. Store the Groq key and owner settings via Wrangler secrets, not source or plain dashboard variables.
- Device TTS for professional, Hindi and Marathi; optional Groq English Orpheus for personal voice. Device fallback if synthesis fails before playback. In-app inbox only.
- `node scripts/audit-secrets.mjs --history` reports possible credential locations without printing values. It does not guarantee that all secrets are absent.
- Scoring/API contracts: see docs/. Keep deployment and rollback checklist with this release.
