# Family Expense Manager

Monorepo for the Family Expense Manager mobile app and REST API.

## Workspace

- `apps/backend`: Express, TypeScript, Mongoose, Firebase Admin, authentication, and family APIs.
- `apps/mobile`: Expo React Native app with Firebase Auth and family-management screens.
- `packages/shared`: shared domain enums, category defaults, and API types.

## Requirements

- Node.js 20.19+ and npm 10+
- MongoDB for starting the backend
- Expo Go on a device for opening the mobile app

## Setup

From the repository root, install all workspace dependencies:

```sh
npm install
```

Copy `apps/backend/.env.example` to `apps/backend/.env` and configure the backend service credentials. Copy `apps/mobile/.env.example` to `apps/mobile/.env` and configure the Firebase web app settings. Set the API URL to your development computer's LAN IP so an Expo Go device can reach it. Never commit either `.env` file.

In Firebase Console, create a Firebase project, enable **Authentication → Email/Password**, and register a web app. Put its values in `apps/mobile/.env` as `EXPO_PUBLIC_FIREBASE_API_KEY`, `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN`, `EXPO_PUBLIC_FIREBASE_PROJECT_ID`, `EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET`, `EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, and `EXPO_PUBLIC_FIREBASE_APP_ID`. Create a Firebase Admin service account and set `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY` in the backend environment. Keep the private key in the backend only; `FIREBASE_PRIVATE_KEY` accepts `\n` line breaks.

## Run

```sh
npm run dev:backend
npm run dev:mobile
```

The backend listens on `http://localhost:3000` by default. Check
`http://localhost:3000/api/v1/health` for the health response.

To open the Expo app, run `npm run dev:mobile`, scan the QR code with Expo Go,
and keep the computer and phone on the same network. `EXPO_PUBLIC_API_BASE_URL`
must be reachable from the phone; `localhost` on a phone refers to the phone itself.

## Phase 2 API and tests

- `POST /api/v1/auth/register-profile`
- `GET`, `PATCH`, and `DELETE /api/v1/users/me`
- `POST /api/v1/families`, `POST /api/v1/families/join`
- `GET`, `PATCH /api/v1/families/me`
- `POST /api/v1/families/me/regenerate-invite`
- `PATCH /api/v1/families/me/members/:memberId/role`
- `DELETE /api/v1/families/me/members/:memberId`
- `POST /api/v1/families/me/leave`

Protected routes require a Firebase ID token in the `Authorization: Bearer <token>` header.
Run `npm run test:backend` to execute the mocked-Firebase API tests.

## Other commands

```sh
npm run build
npm run lint
npm run seed:categories
npm run test:backend
```

The category seed command inserts the specification's default expense
categories as global categories and is safe to run more than once. Backend tests
mock Firebase Admin and the database models, so no database or real Firebase
credentials are needed to run them.

## Scope

Phase 2 provides Firebase authentication and family management. Expense
management, dashboards, budgets, reports, document uploads, and the remaining
planned features are intentionally not implemented yet.
