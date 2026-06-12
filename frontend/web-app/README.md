# E-Commerce Frontend

Next.js 15 e-commerce frontend with React 19, TypeScript, Tailwind CSS, and Shadcn/ui.

## Tech Stack

- **Framework**: Next.js 15 (App Router, Turbopack)
- **Language**: TypeScript
- **Styling**: Tailwind CSS + Shadcn/ui
- **State**: Zustand (client), TanStack Query (server)
- **Auth**: NextAuth.js v5 (supports Keycloak, Google, Facebook)
- **Forms**: React Hook Form + Zod

## Prerequisites

- Node.js 20+ (recommended: 22 LTS)
- npm 10+ or pnpm 9+
- Backend services running (or mock API)

## Environment Setup

1. Copy the example environment file:
   ```bash
   cp .env.example .env.local
   ```

2. Configure required variables in `.env.local`:

   | Variable | Required | Description |
   |----------|----------|-------------|
   | `AUTH_SECRET` | Yes | Session signing secret (generate with `openssl rand -base64 32`) |
   | `NEXT_PUBLIC_API_URL` | Yes | API Gateway URL |
   | `RESEND_API_KEY` | Yes | Email service API key ([get from Resend](https://resend.com/api-keys)) |
   | `KEYCLOAK_CLIENT_SECRET` | For SSO | Keycloak client secret |

3. For OAuth providers (Google, Facebook), configure callback URLs in their respective consoles:
   - Google: `http://localhost:3000/api/auth/callback/google`
   - Facebook: `http://localhost:3000/api/auth/callback/facebook`
   - Keycloak: `http://localhost:3000/api/auth/callback/keycloak`

## Getting Started

```bash
# Install dependencies
npm install

# Start development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser.

## Available Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start dev server with Turbopack |
| `npm run build` | Build for production |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint |
| `npm run test` | Run unit tests (Jest) |
| `npm run test:e2e` | Run E2E tests (Playwright) |

## Project Structure

```
src/
├── app/                    # App Router pages
│   ├── (auth)/             # Auth pages (login, register)
│   ├── (shop)/             # Shop pages (products, cart)
│   ├── (admin)/            # Admin dashboard
│   └── api/                # API routes
├── components/
│   ├── ui/                 # Shadcn/ui components
│   └── ...                 # Feature components
├── lib/
│   ├── api/                # API client
│   └── utils/              # Utilities
├── hooks/                  # Custom React hooks
├── stores/                 # Zustand stores
└── types/                  # TypeScript types
```

## Environment Files

| File | Purpose | Git |
|------|---------|-----|
| `.env.example` | Template for development | Committed |
| `.env.production.example` | Template for production | Committed |
| `.env.local` | Development secrets | Ignored |
| `.env.production.local` | Production secrets | Ignored |

## Production Deployment

1. Copy production template:
   ```bash
   cp .env.production.example .env.production.local
   ```

2. Configure all production variables (see template comments)

3. Build and deploy:
   ```bash
   npm run build
   npm run start
   ```

## Learn More

- [Next.js Documentation](https://nextjs.org/docs)
- [NextAuth.js Documentation](https://authjs.dev)
- [Shadcn/ui Documentation](https://ui.shadcn.com)
- [Tailwind CSS Documentation](https://tailwindcss.com/docs)
