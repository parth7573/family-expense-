# Backend deployment guide (Render)

No deployment has been performed. The repository includes a Render blueprint at `render.yaml` and a monorepo-root Docker build context. The backend image is built from `apps/backend/Dockerfile`, builds `packages/shared` before the API, includes the PDF Noto Sans font, and runs as an unprivileged user.

## 1. Prepare production services

1. Create a MongoDB Atlas production cluster in a region close to the Render service.
2. Create a dedicated database user for this API with only `readWrite` on the application database. Do not reuse an Atlas owner/admin account.
3. Configure Atlas Network Access with Render's outbound IP addresses for this service/region. Prefer Render static outbound IPs if the selected plan supports them. Do not use `0.0.0.0/0` for production.
4. Enable Atlas automated backups/snapshots and choose a retention period. Verify that a restore can be performed before storing real family data.
5. In Firebase Console, create/use the production project and a service account with the least privilege required for Authentication administration and Firebase Cloud Messaging. Store its private key only as a Render secret.
6. Configure the production Cloudinary account and API key/secret; keep credentials private.

## 2. Create the Render service

1. Connect the repository to Render and create a Blueprint deployment from `render.yaml` (repository root as blueprint root).
2. Confirm the web service uses `apps/backend/Dockerfile`, root Docker context `.`, and health check `/api/v1/health`.
3. In the Render service environment, provide the following names. Render supplies `PORT`; `TRUST_PROXY` should match the trusted proxy hop count (Render's standard ingress is one hop).

   - `NODE_ENV`
   - `PORT`
   - `TRUST_PROXY`
   - `CORS_ORIGIN`
   - `MONGODB_URI`
   - `FIREBASE_PROJECT_ID`
   - `FIREBASE_CLIENT_EMAIL`
   - `FIREBASE_PRIVATE_KEY`
   - `CLOUDINARY_CLOUD_NAME`
   - `CLOUDINARY_API_KEY`
   - `CLOUDINARY_API_SECRET`
   - `PUSH_ENABLED`

4. Set `NODE_ENV` to production, `TRUST_PROXY` to `1`, and `PUSH_ENABLED` to `false` until native FCM credentials and device tests are complete. Set `CORS_ORIGIN` to a comma-separated list of exact HTTPS web origins that call the API; wildcard origins are rejected in production. A native app does not require browser CORS, but any web client origin must be listed.
5. Set the Atlas URI with the production database name and TLS. Use Render's secret environment fields for credentials/private keys.
6. Deploy and wait for `/api/v1/health` to pass. Check structured logs for startup and `mongodb_connected`; logs intentionally omit request IP, query string, user data, and secrets.
7. Test registration/sign-in, family isolation, uploads, PDF export (the image contains `apps/backend/assets/fonts/NotoSans-Regular.ttf`), and account deletion against a non-production test family before announcing the API.

## 3. Point EAS builds at the API

Set the following names in the EAS environment for the corresponding profile; store values as EAS environment secrets or file secrets where appropriate, and never commit credentials:

- `EXPO_PUBLIC_API_BASE_URL`
- `EXPO_PUBLIC_FIREBASE_API_KEY`
- `EXPO_PUBLIC_FIREBASE_APP_ID`
- `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
- `EXPO_PUBLIC_FIREBASE_PROJECT_ID`
- `EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET`
- `GOOGLE_SERVICES_JSON` (EAS file variable containing the Firebase Android config)
- `GOOGLE_SERVICE_INFO_PLIST` (EAS file variable containing the Firebase iOS config)

Set `EXPO_PUBLIC_API_BASE_URL` to the HTTPS Render API base including `/api/v1`, for example `https://<your-render-service>.onrender.com/api/v1`. This URL and the Firebase client config values are public app configuration, not service-account secrets. Do not put a Firebase service-account key in the mobile app.

## Operational notes

- `TRUST_PROXY` is numeric and defaults to `1`; never use Express's unsafe `true` setting.
- The general limiter is in-memory and per authenticated identity. Run a single API instance unless/until a shared rate-limit store is configured for multiple replicas.
- Mongo startup retries with bounded exponential delay. Shutdown stops the notification scheduler, closes HTTP connections, then disconnects MongoDB.
- FCM is disabled by default; enable `PUSH_ENABLED` only after Firebase project, native app credentials, and physical-device tests are ready.
