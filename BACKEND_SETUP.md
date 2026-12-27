# Tasty Bites MongoDB backend

The Vite frontend now uses an Express API for customer menu reads, admin sign-in, product management, checkout orders, order status, table management, and restaurant settings. MongoDB access stays on the server.

## Configure MongoDB Atlas

1. Create an Atlas project, database user, and cluster.
2. Add the machine running the API to the cluster Network Access allowlist. For local development, allow your current IP.
3. Copy `.env.example` to `.env` and set `MONGODB_URI`, `JWT_SECRET`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`. Use a long random JWT secret and a unique admin password.
4. Set `FRONTEND_URL` to the Vite app origin. Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, and `SMTP_FROM` so customer email verification and password reset links can be delivered. Keep provider credentials private in `.env`.
5. Do not commit `.env` or put the MongoDB URI in any `VITE_*` variable.

On its first connection the API creates exactly `Veg Pizza` and `Non-Veg Pizza`, seeds the 29 menu products and 12 tables if those collections are empty, and creates the admin account from the environment values. On later starts it moves products from old category names to Veg or Non-Veg based on their `veg` field and removes obsolete category documents. It keeps existing products and orders.

## Run locally

Open two terminals in the project directory:

```powershell
npm run server
```

```powershell
npm run dev
```

Vite proxies `/api` to `http://127.0.0.1:5000`. The API health check is `http://localhost:5000/api/health`.

## Main API routes

| Method | Route | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/api/health` | Public | API and MongoDB status |
| POST | `/api/auth/login` | Public, rate limited | Shared admin/customer login; returns a role-specific short lived JWT |
| POST | `/api/auth/customer/register` | Public, rate limited | Create a customer account and send an email verification link |
| POST | `/api/auth/customer/verify-email` | Public, rate limited | Verify a one-time email token |
| POST | `/api/auth/customer/resend-verification` | Public, rate limited | Resend verification email without revealing whether an account exists |
| POST | `/api/auth/customer/login` | Public, rate limited | Customer sign-in; requires verified email |
| GET | `/api/auth/customer/me` | Verified customer | Read the signed-in customer profile |
| POST | `/api/auth/customer/forgot-password` | Public, rate limited | Send a one-time password reset link without revealing whether an account exists |
| POST | `/api/auth/customer/reset-password` | Public, rate limited | Change password using a one-time reset token |
| GET | `/api/categories` | Public | The two menu categories |
| GET | `/api/products` | Public | Available active menu products |
| GET | `/api/products?includeInactive=true` | Admin | Admin menu list |
| POST/PUT/DELETE | `/api/admin/products` | Admin | Product management |
| POST | `/api/orders` | Public, rate limited | Server-priced counter or delivery order; supports `Idempotency-Key` |
| POST | `/api/orders/:orderId/cancel` | Order token | Cancel only while the order is preparing |
| POST | `/api/payments/verify` | Public | Calls the configured payment verification provider |
| GET/PATCH | `/api/admin/orders` | Admin | Order list and status updates |
| GET | `/api/admin/payments` | Admin | Payment transactions derived from orders |
| GET/POST/PUT/DELETE | `/api/admin/tables` | Admin | Table management |
| GET/PUT | `/api/admin/settings` | Admin | Restaurant settings |
| POST | `/api/admin/reset` | Admin | Explicitly confirmed reset to starter products and tables |

Admin routes require `Authorization: Bearer <token>`. Product category and vegetarian flag are enforced by the API. Checkout totals are recalculated from database prices and validated customization options.

## Payments and production

Counter and delivery order creation work with the database API. For Razorpay Test Mode, set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` in the backend `.env`. The customer checkout creates a Razorpay order server-side, opens Standard Checkout, verifies the returned signature, and confirms the captured amount with Razorpay before marking the MongoDB order as paid. Keep the secret out of frontend variables and source control. The older `PAYMENT_QR_URL` plus `PAYMENT_PROVIDER_VERIFY_URL` flow remains available when Razorpay credentials are not configured.

For deployment, run the API as a Node service and the Vite build as the frontend. Set `CORS_ORIGIN` to the deployed frontend origin, use Atlas credentials with least privilege, configure HTTPS, and keep all secrets in the hosting provider's environment settings.
