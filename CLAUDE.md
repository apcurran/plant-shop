# Plant Shop (Evergreen)

Full-stack e-commerce plant shop. Express API at repo root, React SPA in `client/`.
Express serves the built client (`client/build`) in production (Dokku).

## Structure

- `server.js` — Express entry (helmet, rate limiting, routers, static client)
- `api/routes/` → `api/controllers/` → `db/` — routes stay thin; logic lives in controllers
- `api/middleware/` — `verify-auth`, `verify-admin` (JWT)
- `api/validation/` — request schemas per resource (currently Joi)
- `db/` — pg-promise instance (`index.js`), `db-schema.sql`, seed script; raw SQL, no ORM
- `util/` — helpers (Cloudinary upload, email, order totals, Stripe line items); tests in `util/__test__/`
- `client/src/` — `components/{layout,pages}/` (one folder per component with co-located `.css` and `.test.jsx`), `stores/` (Zustand), `utils/`
- `cypress/e2e/` — end-to-end tests

## Stack

- **Server:** Node 24 (ESM), Express 5, pg-promise (PostgreSQL), Joi, JWT + bcrypt, multer + Cloudinary, Stripe, Nodemailer, helmet, express-rate-limit
- **Client:** React 19, Vite, React Router 7, Zustand, Cloudinary React
- **Testing:** `node:test` (server utils), Vitest + Testing Library (client), Cypress (e2e)
- **Tooling:** oxlint, oxfmt (4-space indent, 80 cols). JS is type-checked via JSDoc (`tsconfig.json` with `checkJs`)

## Commands

Root: `npm run dev` · `npm test` · `npm run lint` · `npm run fmt` · `npm run cy:run`
Client (`cd client`): `npm start` · `npm test` · `npm run build`

## Linting and formatting

- After making code changes, run `npx oxlint --fix`, then run `npx oxfmt`.
- Before finishing, run `npx oxlint --deny-warnings --format=agent`.

## Conventions

- ESM with explicit `.js` extensions in imports
- kebab-case filenames on server; PascalCase component files on client
- Annotate Express handlers with JSDoc types (`import("express").Request`, etc.)
- Validation errors and multer/invalid-upload errors return 400
- Always prefix package installs with `sfw` (e.g. `sfw npm i express`, `sfw npm install`, `sfw npm ci`). Never run a bare `npm install`/`npm i`, in root or `client/`.

## Planned migrations (tentative)

- **Joi → Zod** for validation. Write new schemas so they port easily; don't migrate unless asked.
- **JavaScript → TypeScript** for the Express server. Keep JSDoc types accurate in the meantime.
