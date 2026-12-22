# GreenBasket — Shared engineering rules

## Non-negotiable agent rules
- Work only in the repository and task explicitly named by the user.
- **Never open, read, print, inspect, parse, copy, or modify `.env`, `.env.*`, secrets, credentials, tokens, private keys, or local secret stores.** This includes commands that dump environment variables or recursively print files. Do not use `cat .env`, `printenv`, `env`, `find`/`grep` over secret files, or IDE secret-file previews.
- You may inspect `.gitignore` and `.env.example` only if it contains placeholders and no real values. If unsure, do not inspect it.
- Never ask the user to paste secrets. Use placeholder names in documentation and `.env.example`.
- Do not run destructive commands, reset/clean Git, force-push, amend commits, or commit automatically. The user reviews, tests and commits.
- Do not install a package without proving that the requirement cannot reasonably be met with the existing stack. Explain the reason before adding one.
- Read the smallest relevant set of source files. Do not scan `node_modules`, build output, `.next`, `dist`, coverage, uploads or lockfiles wholesale.
- Do not rewrite unrelated files, reformat the whole repository, rename established files, or change architecture outside the task.
- Follow existing conventions. TypeScript strictness and readable, explicit code are preferred over clever abstractions.
- Do not invent API routes, fields, business rules or design requirements. Check the shared API contract and ask one focused question if a decision blocks safe implementation.
- Keep changes small. Implement only the current task; do not start future parts.
- Before finishing: run the narrowest relevant lint/typecheck/test/build commands that exist, report exact commands and outcomes, list changed files, note risks and manual test steps.
- Do not claim tests passed unless they actually ran successfully.
- Do not create commits. Return a suggested commit message for the user.

## Token-efficient working protocol
1. Read this instruction file and the current task only.
2. Inspect `git status --short` and the minimum files needed. Do not dump the whole repo.
3. Summarize the planned change in at most 5 bullets.
4. Implement only the task.
5. Review the diff for unrelated changes, secrets, debug code and unsafe assumptions.
6. Run targeted checks; don't run expensive full suites unless relevant or requested.
7. Return: summary, files changed, checks, manual verification, known limitations, suggested commit.
8. If blocked, stop and ask instead of guessing.

## Product and security rules
- Validate all untrusted input on the server; use allowlists and sensible bounds.
- Enforce ownership and role authorization in backend services/controllers, not merely by hiding UI.
- Never trust client-supplied price, discount, stock, role, payment status, owner ID or order totals.
- Use stable IDs, indexes for common queries, pagination limits and consistent error responses.
- Avoid leaking stack traces, secrets, database details or provider credentials to clients.
- Keep loading, error, empty and success states for user-facing async flows.
- Respect keyboard navigation, accessible labels, focus states, reduced-motion preferences and responsive layouts.
- Use Shadcn components already installed before considering another UI library.
- Use Motion only for the required purposeful animations; avoid animation for its own sake.

# GreenBasket Client — Agent Instructions

## Mission
Build the GreenBasket Next.js frontend using the existing repository, existing Shadcn installation and Better Auth. Follow `GreenBasket-Implementation-Plan.md` and `docs/API-CONTRACT.md`. Work only on the current assigned part.

## Existing project context supplied by the owner
- Next.js + TypeScript initialized using Shadcn preset.
- Better Auth installed and basic setup plus MongoDB adapter started.
- Shadcn components were bulk-added.
- Initial frontend commit exists.
Do not recreate the project or reinstall existing packages. Inspect package scripts and current structure selectively. Do not assume every added Shadcn component is needed.

## Frontend-specific rules
- Use App Router conventions already present.
- Prefer Server Components by default; add `"use client"` only for interactive state, browser APIs or client-only libraries.
- Reuse Shadcn components, Tailwind utilities and existing design tokens. Do not add another component library.
- Use native form semantics, labels, keyboard accessibility, focus states and useful validation messages.
- Use the existing validation solution if installed. Do not add Zod/React Hook Form solely by habit; add only if absent and justified by complex forms.
- Use Motion only for the three hero slides, viewport entrance effects and subtle hover transitions required by the assignment. Respect `prefers-reduced-motion`.
- Do not put secrets in `NEXT_PUBLIC_*`. Public variables may contain only genuinely public values.
- Better Auth owns identity/session. Do not implement custom password storage or duplicate login endpoints.
- Do not trust role data from local storage or client-side route guards. Backend authorization is authoritative. Client guards are UX, not security.
- Use one typed API client wrapper with base URL, bearer token strategy, JSON parsing and normalized errors. Do not create one fetch abstraction per feature.
- Do not hardcode dashboard metrics or product data in completed features. Temporary fixtures must be isolated and removed when API integration is done.
- Do not store authoritative product prices or payment status in client state.
- Cart count and cart data should remain consistent after mutations; handle loading, empty and error states.
- Protect post-login redirect destinations against open redirects: allow only safe same-origin relative paths.
- Use accessible skeletons, toasts already present in the project, and Shadcn empty states.
- Use `next/image` only with configured trusted image hosts or a safe image strategy. ImgBB image URLs come from backend API data; do not expose its API key.
- No optional wishlist/reviews/coupons before mandatory requirements pass.

## Task prompt template
Use this template for each part:
> Read `CLIENT-AGENT.md` and only the files needed. Never inspect `.env` or secrets. First report a plan of at most five bullets. Implement only this task. Preserve existing working code and Shadcn components. Do not add dependencies unless justified. Run targeted checks, inspect the diff, and report changed files, checks, manual test steps, risks and one suggested Conventional Commit. Do not commit.

## Frontend acceptance checklist
- [ ] Responsive at mobile, tablet and desktop widths.
- [ ] Loading, error, empty and success states for data flows.
- [ ] Keyboard accessible and labels/validation understandable.
- [ ] No secrets or privileged logic in browser code.
- [ ] No hardcoded data in completed API-backed features.
- [ ] Backend API contract followed exactly.
- [ ] No unnecessary packages or unrelated file changes.
- [ ] Lint/typecheck/build relevant to the task pass.
