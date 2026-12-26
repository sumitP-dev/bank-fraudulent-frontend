# Fraud detection frontend

React, TypeScript and Vite dashboard for fraud analysts. The API and the full plan (`PLAN.md`) live in the
separate `backend` repository. The dashboard itself is Phase 6; until then this is only a tested skeleton.

## Commands

- `npm ci`: install the locked dependencies
- `npm run dev`: development server on http://127.0.0.1:5173
- `npm test`, `npm run lint`, `npm run build`

## Rules

1. Work on one phase at a time, and wait for approval before the next.
2. Write tests with each feature.
3. Never commit secrets. Every `VITE_` variable is public in the built JavaScript.
4. Roles and permissions are checked on the server. Hiding a button is not access control.
5. Remarks and beneficiary names are untrusted: render them as text, never with `dangerouslySetInnerHTML`.
6. Do not add libraries outside the plan without asking.
