# Next.js template

This is a Next.js template with shadcn/ui.

## Adding components

To add components to your app, run the following command:

```bash
npx shadcn@latest add button
```

This will place the ui components in the `components` directory.

## Using components

To use the components in your app, import them as follows:

```tsx
import { Button } from "@/components/ui/button";
```

## Backend API

The frontend proxies `/api/v1/*` requests to the GreenBasket server. During
development, the default backend origin is `http://localhost:5000`, matching
the server's default port. If the server uses another origin, set
`BACKEND_API_URL` in the frontend environment to the origin only, for example
`http://localhost:5001`, then restart the Next.js dev server. Production
deployments must configure this value.
