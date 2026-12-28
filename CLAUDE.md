# Fraud detection frontend

React, TypeScript and Vite dashboard for fraud analysts. The API and the full plan (`PLAN.md`) live in the
separate `backend` repository. Start the API first with `make up` there, add yourself with `make staff NAME=asha ROLE=admin`, and
run `make demo` for something to look at.

## Commands

- `npm ci`: install the locked dependencies
- `npm run dev`: development server on http://127.0.0.1:5173
- `npm test`, `npm run lint`, `npm run build`

## How it works

- `src/api.ts` is the only file that talks to the server. Its types mirror the backend's response schemas.
- The page is in the address after `#` (`src/route.ts`), including the alert filters.
- Login is an HttpOnly cookie, so JavaScript never sees it. The backend only accepts the address in its
  `DASHBOARD_ORIGIN` (default http://127.0.0.1:5173). Open that address, not `localhost`: the cookie is tied to the host.
- The build adds a content security policy that allows only our own files and `VITE_API_BASE_URL`. When hosting it,
  also send the header `Content-Security-Policy: frame-ancestors 'none'`, which a page cannot set itself.

## Rules

1. Work on one phase at a time, and wait for approval before the next.
2. Write tests with each feature.
3. Never commit secrets. Every `VITE_` variable is public in the built JavaScript.
4. Roles and permissions are checked on the server. Hiding a button is not access control.
5. Remarks and beneficiary names are untrusted: render them as text, never with `dangerouslySetInnerHTML`.
6. Do not add libraries outside the plan without asking.
