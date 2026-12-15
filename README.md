# Family Expense Manager

Monorepo for the Family Expense Manager mobile app and REST API.

## Phase 1 workspace

- `apps/backend`: Express, TypeScript, and Mongoose API foundation.
- `apps/mobile`: Expo React Native TypeScript app foundation.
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

Copy `apps/backend/.env.example` to `apps/backend/.env`, fill in the service credentials, and ensure MongoDB is available at the configured URI. Copy `apps/mobile/.env.example` to `apps/mobile/.env` and replace the example IP with your development computer's LAN IP so an Expo Go device can reach the API.

## Run

```sh
npm run dev:backend
npm run dev:mobile
```

The backend listens on `http://localhost:3000` by default. Check
`http://localhost:3000/api/v1/health` for the health response.

To open the Expo app, run `npm run dev:mobile`, scan the QR code with Expo Go,
and keep the computer and phone on the same network. Set
`EXPO_PUBLIC_API_BASE_URL` is set in `apps/mobile/.env` to an address reachable
from the phone; `localhost` on a phone refers to the phone itself.

## Other commands

```sh
npm run build
npm run lint
npm run seed:categories
```

The category seed command inserts the specification's default expense
categories as global categories and is safe to run more than once.

## Scope

This repository currently contains Phase 1 foundations only. Authentication,
family workflows, expense and budget operations, reports, uploads, and other
business features are intentionally not implemented yet.
