# NeuroScan Frontend Development

## Requirements

- Node.js 22+ (tested with Node 22/26)
- npm 10 or newer

From the repository root, install dependencies:

```bash
npm install
```

## Configure frontend environment

Copy `.env.example` to `.env` in `apps/portal`:

```bash
cp apps/portal/.env.example apps/portal/.env
```

Available environment variables:
- `VITE_BACK_END_URL`: URL of the .NET 8 WebApi (default: `http://localhost:5000`)
- `VITE_AI_WORKER_URL`: URL of the FastAPI 3D Residual U-Net AI Worker (default: `http://localhost:8000`)

## Run applications

Start the development server for the portal application:

```bash
npm run dev
```

The portal server will be available at `http://localhost:3000`.

## Quality checks

Run tests across all workspaces:

```bash
npm run test
```

Run TypeScript typecheck across all workspaces:

```bash
npm run typecheck
```

Run ESLint across all workspaces:

```bash
npm run lint
```
