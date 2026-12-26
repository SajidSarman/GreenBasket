# GreenBasket – Smart Grocery Marketplace & Delivery System

GreenBasket is a full-stack online grocery ordering and delivery platform. Customers browse products from local stores, manage a cart, check out with delivery details, pay online or with cash on delivery, track orders, and use a Gemini-powered grocery shopping assistant. Store managers manage their assigned store's products and orders, while administrators manage stores, categories, managers, orders, and payment transactions.

## Live URL

- Live site: `https://your-greenbasket-live-url.example.com` (replace with the deployed URL)
- Backend API: configure `BACKEND_API_URL` to the deployed GreenBasket server origin.

## Key Features

### Customer experience
- Responsive home page with a three-slide animated hero, dynamic featured products, special offers, benefits, and how-it-works sections.
- Shop page with search, category and availability filters, sorting, pagination, responsive product cards, and product details.
- Product details with store information, stock status, discount pricing, login-gated access, and Add to Cart that updates the navbar cart count.
- Cart with quantity controls, remove actions, live totals, and checkout flow with delivery address collection.
- Stripe checkout and success, fail, and cancel return pages, plus cash-on-delivery support.
- Customer dashboard with live order statistics, recent orders, order history, cancellation, profile management, and saved delivery address.

### AI Grocery Assistant
- Signed-in customer chat powered by `POST /api/v1/assistant/chat` and Google Gemini on the backend.
- Suggested questions cover product recommendations, unavailable-item alternatives, weekly shopping lists, meal-based groceries, product units and quantities, and current offers.
- Answers are grounded in the current active product catalogue and cannot place orders, reserve stock, or change prices.
- Loading indicators, retry support, API error handling, `429 RATE_LIMITED` countdown handling with `Retry-After`, and 1–1000 character client-side validation.
- Local conversation view only; the assistant endpoint is stateless and does not store chat history.

### Authentication and account recovery
- Better Auth email/password registration and login, plus Google social sign-in.
- Password policy validation: at least 6 characters, one uppercase letter, and one lowercase letter.
- Role selection during registration for customer or store-manager accounts.
- Forgot-password request and reset-password pages using Better Auth reset tokens, with reset email delivery through Resend.
- Role-aware protected dashboard routes and safe same-origin post-login redirects, with role-based dashboard fallback.

### Dashboards
- **Customer:** overview, orders, order details, grocery assistant, and profile.
- **Store Manager:** overview, assigned-store product management, add/edit/delete products with image upload, incoming orders and status updates, and profile.
- **Admin:** overview analytics, store-manager activation/deactivation, stores, categories, orders, transactions, and profile.
- Dashboard analytics use real backend data, including Recharts visualisations.

### UX and reliability
- Loading skeletons, route loading UI, custom 404 and error pages, empty states, and toast notifications.
- Responsive layouts for mobile, tablet, and desktop, including scrollable data tables.
- Keyboard-accessible controls, semantic labels, focus-visible rings, ARIA live/status regions, and reduced-motion support.
- Motion animations for hero slides, section entrance reveals, and subtle hover transitions.

## Tech Stack and npm Packages

### Core
- `next` 16.5.1 – App Router, server components, rewrites, and production build.
- `react` / `react-dom` 19.3.1 – UI runtime.
- `typescript` – strict type checking.
- `tailwindcss` / `@tailwindcss/postcss` / `tw-animate-css` – styling and utility animations.

### Authentication and data
- `better-auth` – email/password, Google OAuth, JWT plugin, password reset requests.
- `@better-auth/mongo-adapter` / `mongodb` – Better Auth MongoDB persistence.

### UI and interaction
- `shadcn` / `@shadcn/react` / `@base-ui/react` – Shadcn component primitives and chat components.
- `class-variance-authority` / `cn` – component variants and class merging.
- `lucide-react` – interface icons.
- `motion` – purposeful hero, reveal, and hover animations.
- `recharts` – dashboard charts.
- `next-themes` – light/dark theme support.
- `date-fns` / `react-day-picker` – date utilities and calendar primitives.
- `embla-carousel-react` / `cmdk` / `input-otp` / `react-resizable-panels` / `shiki` – installed Shadcn component dependencies available to generated UI primitives.

### Tooling
- `eslint` / `eslint-config-next` – linting.
- `prettier` / `prettier-plugin-tailwindcss` – formatting.

## Environment Variables

Create a local `.env` file (never commit it) and configure the following placeholder values in your hosting provider. Do not expose server-side secrets with a `NEXT_PUBLIC_` prefix.

| Variable | Purpose |
| --- | --- |
| `BACKEND_API_URL` | Origin of the GreenBasket backend API, for example `https://your-api-origin.example.com`. Required in production; defaults to `http://localhost:5000` in development. |
| `BETTER_AUTH_URL` | Public origin of this Next.js app, for example `https://your-greenbasket-live-url.example.com`. |
| `MONGODB_URI` | MongoDB Atlas connection string used by Better Auth. Never commit or expose it. |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID configured in Better Auth. |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret configured in Better Auth. |
| `RESEND_API_KEY` | Server-only Resend API key used to send password reset emails. |
| `AUTH_EMAIL_FROM` | Verified sender address for password reset emails, for example `GreenBasket <no-reply@example.com>`. |

The backend server separately requires its own environment values, including `GEMINI_API_KEY` and Stripe settings documented in the server repository. Keep those values on the server only.

## Getting Started

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

### Scripts

```bash
npm run dev        # start Next.js in development
npm run lint       # run ESLint
npm run typecheck  # run TypeScript without emitting files
npm run build      # create a production build
npm run start      # start the production server after build
```

## Backend API Integration

The frontend proxies `/api/v1/*` requests to the GreenBasket server through Next.js rewrites in `next.config.ts`.

- During development the default backend origin is `http://localhost:5000`, matching the server's default port.
- In production, set `BACKEND_API_URL` to the backend origin only (for example `https://your-api-origin.example.com`).
- The backend owns pricing, stock, order totals, payment status, role/status authorization, Stripe webhooks, and Gemini credentials.

## Deployment Notes

- Deploy the Next.js app and configure all environment variables above.
- Set `BETTER_AUTH_URL` and the backend CORS allowlist to the exact deployed frontend origin.
- Configure Google OAuth redirect URLs for the deployed domain.
- Verify the `AUTH_EMAIL_FROM` sender in Resend before relying on password reset emails in production.
- Use MongoDB Atlas as a replica set; backend order and cancellation flows use transactions.
- Ensure backend `BACKEND_API_URL`, Stripe webhook endpoints, and payment return URLs point to production origins.
