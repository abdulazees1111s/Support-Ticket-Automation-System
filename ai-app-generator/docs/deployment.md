# Deployment

## Backend on Railway or Render

1. Create a PostgreSQL database.
2. Set environment variables:

```bash
DATABASE_URL=postgresql://...
JWT_SECRET=long-random-production-secret
FRONTEND_ORIGIN=https://your-frontend.vercel.app
PORT=4000
```

3. Build command:

```bash
npm install && npm run build --workspace shared && npm run build --workspace backend && npm run db:push --workspace backend
```

4. Start command:

```bash
npm run start --workspace backend
```

## Frontend on Vercel

1. Set root directory to `ai-app-generator/frontend` or configure the monorepo project.
2. Set environment variables:

```bash
NEXT_PUBLIC_API_URL=https://your-backend.example.com
```

3. Build command:

```bash
npm run build
```

## Local Development

Run backend and frontend in separate terminals:

```bash
cd ai-app-generator
npm install
npm run db:push
npm run dev:backend
npm run dev:frontend
```

Create a user from the frontend, paste a sample config from `samples`, generate an app, and open the generated runtime page.
