# Security review and route access

## Review summary

A read-only backend security review found no exploitable vulnerabilities in the reviewed backend. The checks below describe the application's route-level controls and remaining production dependency advisories; a clean source review does not mean dependencies are advisory-free.

Authenticated routes verify a Firebase Bearer token and resolve the application user from the verified identity. Family routes derive `familyId` and role from the active membership loaded by middleware; client-supplied family IDs are not authoritative. Family-scoped reads and writes must use `request.familyId`. User-owned notification and device-token operations additionally filter by the authenticated `request.user._id`.

## Route inventory

`Family member` includes active family members and admins. `Admin` means active family admin. Account/profile routes require Firebase authentication but do not require a family. Expense, document, and notification detail operations also apply owner/admin checks in their controllers where applicable.

| Method | Path | Authentication | Role |
|---|---|---|---|
| GET | `/account-deletion` | Public | None |
| GET | `/privacy` | Public | None |
| GET | `/api/v1/health` | Public | None |
| POST | `/api/v1/auth/register-profile` | Firebase Bearer | Authenticated Firebase user |
| POST | `/api/v1/families` | Firebase Bearer | Signed-in user without an active family |
| POST | `/api/v1/families/join` | Firebase Bearer | Signed-in user not already in an active family |
| GET | `/api/v1/families/me` | Firebase Bearer | Family member |
| PATCH | `/api/v1/families/me` | Firebase Bearer | Admin |
| POST | `/api/v1/families/me/regenerate-invite` | Firebase Bearer | Admin |
| PATCH | `/api/v1/families/me/members/:memberId/role` | Firebase Bearer | Admin |
| DELETE | `/api/v1/families/me/members/:memberId` | Firebase Bearer | Admin |
| POST | `/api/v1/families/me/leave` | Firebase Bearer | Family member (last-admin guard) |
| GET | `/api/v1/users/me` | Firebase Bearer | Authenticated user |
| PATCH | `/api/v1/users/me` | Firebase Bearer | Authenticated user |
| DELETE | `/api/v1/users/me` | Firebase Bearer | Authenticated user (last-admin guard) |
| GET | `/api/v1/categories` | Firebase Bearer | Family member |
| POST | `/api/v1/categories` | Firebase Bearer | Family member |
| PATCH | `/api/v1/categories/:id` | Firebase Bearer | Admin |
| DELETE | `/api/v1/categories/:id` | Firebase Bearer | Admin |
| GET | `/api/v1/dashboard/summary` | Firebase Bearer | Family member |
| GET | `/api/v1/dashboard/home-extras` | Firebase Bearer | Family member |
| GET | `/api/v1/dashboard/monthly-trend` | Firebase Bearer | Family member |
| GET | `/api/v1/budgets` | Firebase Bearer | Family member |
| PUT | `/api/v1/budgets` | Firebase Bearer | Admin |
| POST | `/api/v1/budgets/preview` | Firebase Bearer | Family member |
| POST | `/api/v1/budgets/copy-previous` | Firebase Bearer | Admin |
| POST | `/api/v1/expenses` | Firebase Bearer | Family member |
| GET | `/api/v1/expenses` | Firebase Bearer | Family member |
| GET | `/api/v1/expenses/:id` | Firebase Bearer | Family member; family-scoped record |
| PATCH | `/api/v1/expenses/:id` | Firebase Bearer | Creator or admin |
| DELETE | `/api/v1/expenses/:id` | Firebase Bearer | Creator or admin |
| POST | `/api/v1/expenses/:id/receipt` | Firebase Bearer | Family member; family-scoped expense |
| DELETE | `/api/v1/expenses/:id/receipt` | Firebase Bearer | Family member; family-scoped expense |
| POST | `/api/v1/documents` | Firebase Bearer | Family member |
| GET | `/api/v1/documents` | Firebase Bearer | Family member |
| GET | `/api/v1/documents/:id` | Firebase Bearer | Family member; family-scoped record |
| PATCH | `/api/v1/documents/:id` | Firebase Bearer | Uploader or admin |
| DELETE | `/api/v1/documents/:id` | Firebase Bearer | Uploader or admin |
| GET | `/api/v1/reports/monthly` | Firebase Bearer | Family member |
| GET | `/api/v1/reports/yearly` | Firebase Bearer | Family member |
| GET | `/api/v1/reports/monthly/export.csv` | Firebase Bearer | Family member |
| GET | `/api/v1/reports/monthly/export.pdf` | Firebase Bearer | Family member |
| GET | `/api/v1/notifications` | Firebase Bearer | Family member; own notifications |
| GET | `/api/v1/notifications/unread-count` | Firebase Bearer | Family member; own notifications |
| GET | `/api/v1/notifications/preferences` | Firebase Bearer | Authenticated user; own preferences |
| PUT | `/api/v1/notifications/preferences` | Firebase Bearer | Authenticated user; own preferences |
| POST | `/api/v1/notifications/read-all` | Firebase Bearer | Family member; own notifications |
| PATCH | `/api/v1/notifications/:id/read` | Firebase Bearer | Family member; own notification |
| DELETE | `/api/v1/notifications/:id` | Firebase Bearer | Family member; own notification |
| POST | `/api/v1/notifications/devices` | Firebase Bearer | Family member; own device token |
| DELETE | `/api/v1/notifications/devices/:token` | Firebase Bearer | Family member; own device token |

Every API route validates body, parameters, and query values with Zod, using explicit empty schemas where an input component is unused. Upload middleware authenticates first and caps uploads at 10 MB total (images 5 MB; PDFs 10 MB). Helmet, Mongo operator sanitization, 1 MB JSON/urlencoded body limits, and configured-origin CORS are applied globally. Production requires explicit non-wildcard `CORS_ORIGIN`.

## Isolation and automated coverage

`familyId` is obtained from the active database membership middleware, never accepted as authorization input. Category, budget, expense/receipt, document, dashboard, report/export, and notification data access is scoped to the current family. Notifications and device tokens are scoped to the current user as well. Existing integration tests cover family-scoped expense/category/dashboard/report/budget/document behavior; notification tests cover user ownership and family scoping. The account-deletion test verifies auth cleanup and deletion of that user's notification records and device tokens.

Rate limits are separated by use: Firebase profile registration and family invite-code attempts keep strict route-specific limits; the general API limit is 600 requests per 15 minutes per verified Firebase identity (or IP before/without valid identity). Upload and export limits remain route-specific. Render's single proxy hop is represented by `TRUST_PROXY=1`; configure it to match the trusted proxy chain, not `true`.

## Account deletion and public policy pages

`DELETE /api/v1/users/me` checks last-admin transfer, anonymizes the profile, removes active membership, deletes Firebase Authentication, and deletes notification preferences, notifications, and device tokens. If the user is the sole active member, the family is soft-deleted. Family financial/audit history is retained with the user profile anonymized so shared records remain consistent. The public Play Store pages are `/account-deletion` and `/privacy`.

## Production dependency audit

Ran `npm audit --omit=dev` on the monorepo after adding push dependencies. The audit reported 21 advisories (8 high, 13 moderate, 0 critical). The backend workspace-only production audit reported 8 moderate advisories and no high/critical advisories, all through `firebase-admin`'s Google Cloud Firestore/Storage request dependencies (`@google-cloud/firestore`, `@google-cloud/storage`, `gaxios`, `google-gax`, `retry-request`, `teeny-request`, and `uuid`).

The suggested backend fix is a major `firebase-admin` upgrade to 14.7.0. It was not applied without compatibility validation. The monorepo dry-run `npm audit fix --dry-run --omit=dev` failed with `ERESOLVE` and proposed an Expo 52 downgrade, which is not compatible with this app's Expo 58 SDK. Other reported paths include:

- `firebase` 12.5.0 and `@react-native-firebase/app` -> Firestore and `@grpc/grpc-js` (high). The mobile app uses Firebase Authentication and FCM, not Firestore; nevertheless these transitive packages are installed and must be revisited with compatible Firebase/Expo upgrades.
- `react-native-svg` -> `css-select` / `domutils` (high and moderate). The suggested fix is a major downgrade to SVG 10.0.0, incompatible with the current React Native/Expo stack. No safe in-range fix was identified.
- Expo 58 -> `@expo/fingerprint` / `minimatch` (moderate). The audit only suggested downgrading Expo to 52.0.49, so it was not applied.
- `firebase-admin` 13 -> Google Cloud request packages (moderate). Backend does not use Firestore or Cloud Storage directly; authentication and FCM are used. Upgrade to a patched compatible Admin release before treating this as resolved.

These are not marked as harmless: the fixes suggested by npm are incompatible major changes, and dependency advisories remain open. Re-run the audit after dependency upgrades and validate on a physical Android/iOS build.
