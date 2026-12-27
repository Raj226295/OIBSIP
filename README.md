# Tasty Bites QR Menu

React/Vite customer menu and admin dashboard with an Express/Mongoose API.

## Quick start

1. Copy `.env.example` to `.env` and add your private MongoDB Atlas URI, JWT secret, and admin login values.
2. Run `npm run server` in one terminal.
3. Run `npm run dev` in another terminal.

The frontend development server proxies `/api` requests to the backend on port 5000. API collections are initialized on the first successful database connection. Detailed Atlas setup, routes, payment integration, and deployment notes are in [BACKEND_SETUP.md](./BACKEND_SETUP.md).

`npm run build` creates the frontend production build. `npm run lint` checks the source files.
