# Plant Shop (Evergreen)

Full-stack e-commerce plant shop. Express API at repo root, React SPA in `client/`.
Express serves the built client (`client/build`) in production (Dokku).

## Structure

- `server.js` — Express entry (helmet, rate limiting, routers, static client)
- `api/routes/` → `api/controllers/` → `db/` — routes stay thin; logic lives in controllers
- `api/middleware/` — `verify-auth`, `verify-admin` (JWT)
- `api/validation/` — request schemas per resource (Zod v4: `z.strictObject`, sync `parse`; `ZodError` → 400 via `format-validation-error.ts`)
- `db/` — pg-promise instance (`index.js`), `db-schema.sql`, seed script; raw SQL, no ORM
- `util/` — helpers (Cloudinary upload, email, order totals, Stripe line items); tests in `util/__test__/`
- `client/src/` — `components/{layout,pages}/` (one folder per component with co-located `.css` and `.test.jsx`), `stores/` (Zustand), `utils/`
- `cypress/e2e/` — end-to-end tests

## Stack

- **Server:** Node 24 (ESM), Express 5, pg-promise (PostgreSQL), Zod, JWT + bcrypt, multer + Cloudinary, Stripe, Nodemailer, helmet, express-rate-limit
- **Client:** React 19, Vite, React Router 7, Zustand, Cloudinary React
- **Testing:** `node:test` (server utils), Vitest + Testing Library (client), Cypress (e2e)
- **Tooling:** oxlint, oxfmt (4-space indent, 80 cols). `tsc` type-checks server `.ts` files only (`strict`, `checkJs` off, `noEmit`); Node runs `.ts` directly, no build step

## Commands

Root: `npm run dev` · `npm test` · `npm run typecheck` · `npm run lint` · `npm run fmt` · `npm run cy:run`
Client (`cd client`): `npm start` · `npm test` · `npm run build`

## Linting and formatting

Formatting and lint fixes run automatically via hooks after each edit; don't run oxlint/oxfmt manually or hand-format code.

## Conventions

- ESM with explicit file extensions in imports, matching the real file (`.ts` or `.js`). `tsc` doesn't flag a stale `.js` path to a renamed file, but Node crashes on it
- Use `import type` for imports only used as types
- Prefer function declarations (`function foo() {}`) for named functions; use arrow functions only where needed, such as inline callbacks
- kebab-case filenames on server; PascalCase component files on client
- `.ts` files: type annotations in code, JSDoc for descriptions only. Unconverted `.js` files: keep JSDoc types (`import("express").Request`, etc.)
- Validation errors and multer/invalid-upload errors return 400
- Always prefix package installs with `sfw` (e.g. `sfw npm i express`, `sfw npm install`, `sfw npm ci`). Never run a bare `npm install`/`npm i`, in root or `client/`.

## Migration in progress

- **JavaScript → TypeScript** for the Express server, file by file. JS and TS files coexist; keep JSDoc types accurate in files not converted yet.
