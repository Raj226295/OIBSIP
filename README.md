# 🍕 Tasty Bites – Pizza Delivery Application

<p align="center">
  <strong>A Complete Full-Stack Pizza Ordering & Restaurant Management System</strong>
</p>

<p align="center">
  Built as part of the <strong>OASIS INFOBYTE Web Development & Designing Internship</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Internship-OASIS%20INFOBYTE-orange?style=for-the-badge" alt="OASIS INFOBYTE" />
  <img src="https://img.shields.io/badge/Stack-MERN-green?style=for-the-badge" alt="MERN Stack" />
  <img src="https://img.shields.io/badge/Frontend-React-blue?style=for-the-badge" alt="React" />
  <img src="https://img.shields.io/badge/Database-MongoDB-brightgreen?style=for-the-badge" alt="MongoDB" />
</p>

---

## 🌐 Live Demo

**Live Website:** [Add Your Deployed Website URL Here]

**GitHub Repository:** [Oasis-Infobyte-Pizza-Delivery](https://github.com/Raj226295/Oasis-Infobyte-Pizza-Delivery)

> Note: The live demo will be available after deployment. Follow the local setup instructions below to run the project.

---

## 📖 About The Project

Tasty Bites is a full-stack pizza delivery and restaurant management application developed as part of the OASIS INFOBYTE Web Development & Designing Internship – Level 3, Task 1.

The application provides a complete pizza ordering experience for customers and a management dashboard for administrators.

Customers can explore Veg and Non-Veg pizzas, customize their pizzas, place orders, make payments, and track order status.

Administrators can manage products, orders, restaurant settings, and inventory through a dedicated admin dashboard.

---

## ✨ Features

### 👤 Customer Features

- User Registration and Email Verification
- Secure Login with JWT Authentication
- Forgot Password and Password Reset
- Browse Veg and Non-Veg Pizza Categories
- Explore Pizza Products
- Custom Pizza Builder
- Select Pizza Base, Sauce, Cheese and Vegetables
- View Order Summary
- Place Pizza Orders
- Razorpay Payment Integration (Test Mode)
- Order Status Tracking
- Customer Profile Management
- Order History

### 🛠️ Admin Features

- Separate Admin Login
- Secure Admin Authentication
- Admin Dashboard
- Product Management (Add, Edit, Delete)
- Order Management
- Update Order Status
- Inventory Management
- Manage Pizza Bases, Sauces, Cheese and Vegetables
- Restaurant Settings Management
- Payment Transaction Overview

### 🔐 Security Features

- JWT-Based Authentication
- Password Hashing with bcrypt
- Protected API Routes
- Role-Based Authorization
- Email Verification
- Password Reset Tokens
- API Rate Limiting
- Secure Environment Variables

---

## 🧰 Tech Stack

| Technology | Purpose |
|---|---|
| React.js | Frontend UI |
| Vite | Development & Build Tool |
| Tailwind CSS | Styling |
| Node.js | Backend Runtime |
| Express.js | REST API |
| MongoDB | Database |
| Mongoose | Database Modeling |
| JWT | Authentication |
| bcryptjs | Password Hashing |
| Nodemailer | Email Verification & Password Reset |
| Razorpay | Payment Integration (Test Mode) |
| Framer Motion / GSAP | Animations |
| Lucide React | Icons |

---

## 📂 Project Structure

```text
Oasis-Infobyte-Pizza-Delivery/
│
├── public/
│
├── server/
│   ├── models/
│   ├── routes/
│   ├── middleware/
│   ├── config/
│   └── index.js
│
├── src/
│   ├── components/
│   ├── pages/
│   ├── assets/
│   ├── lib/
│   └── ...
│
├── .env.example
├── .gitignore
├── BACKEND_SETUP.md
├── CHECKOUT_API.md
├── ORDER_CANCELLATION_API.md
├── PRODUCT.md
├── PRODUCT_REVIEWS_API.md
├── README.md
├── package.json
└── vite.config.js
```

---

## ⚙️ Installation & Setup

Follow these steps to run the project on your local machine.

### 1. Prerequisites

Install the following:

- Node.js (LTS Version)
- npm
- MongoDB Atlas Account
- Git

### 2. Clone Repository

```bash
git clone https://github.com/Raj226295/Oasis-Infobyte-Pizza-Delivery.git
```

### 3. Open Project Folder

```bash
cd Oasis-Infobyte-Pizza-Delivery
```

### 4. Install Dependencies

```bash
npm install
```

### 5. Configure Environment Variables

Create your environment file from the example.

**Windows PowerShell:**

```powershell
Copy-Item .env.example .env
```

Open `.env` and configure your credentials.

```env
MONGODB_URI=your_mongodb_atlas_connection_string

JWT_SECRET=your_long_random_secret

NODE_ENV=development

ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=your_secure_admin_password
ADMIN_NAME=Restaurant Admin

PORT=5000

CORS_ORIGIN=http://localhost:5173,http://localhost:5174

FRONTEND_URL=http://localhost:5174

TAX_RATE=0.05
DELIVERY_FEE=0

SMTP_HOST=your_smtp_host
SMTP_PORT=587
SMTP_USER=your_email
SMTP_PASSWORD=your_email_app_password
SMTP_FROM=Tasty Bites Pizza <your_email@example.com>

PAYMENT_QR_URL=
PAYMENT_PROVIDER_VERIFY_URL=
PAYMENT_PROVIDER_API_KEY=

RAZORPAY_KEY_ID=your_razorpay_test_key_id
RAZORPAY_KEY_SECRET=your_razorpay_test_secret
```

**Important:** Never upload your actual `.env` file, database password, JWT secret, SMTP password, or Razorpay secret to GitHub.

### 6. Configure MongoDB Atlas

1. Create an account on [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Create a new project.
3. Create a database cluster.
4. Create a database user.
5. Configure Network Access to allow your development machine.
6. Copy your MongoDB connection string.
7. Add it to `MONGODB_URI` in your `.env` file.

### 7. Start Backend Server

Open the first terminal:

```bash
npm run server
```

Backend API:

```text
http://localhost:5000
```

API Health Check:

```text
http://localhost:5000/api/health
```

### 8. Start Frontend

Open a second terminal in the project directory:

```bash
npm run dev
```

Open the local URL displayed by Vite in your browser. The default URL is:

```text
http://localhost:5173
```

---

## 💳 Razorpay Test Mode

The application supports Razorpay Test Mode.

To configure payments:

1. Create an account on [Razorpay](https://razorpay.com/).
2. Open the Test Mode dashboard.
3. Generate your Test API Key ID and Secret.
4. Add both values to the backend `.env` file.
5. Restart the backend server.

Never expose your Razorpay Secret Key in frontend code.

---

## 🔗 Important API Routes

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | API Health Check |
| POST | `/api/auth/customer/register` | Customer Registration |
| POST | `/api/auth/customer/login` | Customer Login |
| POST | `/api/auth/customer/verify-email` | Email Verification |
| POST | `/api/auth/customer/forgot-password` | Forgot Password |
| POST | `/api/auth/customer/reset-password` | Reset Password |
| GET | `/api/auth/customer/me` | Customer Profile |
| GET | `/api/categories` | Pizza Categories |
| GET | `/api/products` | Pizza Products |
| POST | `/api/orders` | Create Order |
| POST | `/api/payments/verify` | Payment Verification |

For complete API documentation, check:

- `BACKEND_SETUP.md`
- `CHECKOUT_API.md`
- `PRODUCT_REVIEWS_API.md`
- `ORDER_CANCELLATION_API.md`

---

## 🏗️ Build & Production

Create the frontend production build:

```bash
npm run build
```

Run lint checks:

```bash
npm run lint
```

Preview the production build:

```bash
npm run preview
```

For production deployment, configure the frontend, backend, MongoDB Atlas, environment variables, CORS, email service, and HTTPS.

---

## 🚀 Deployment

Suggested hosting platforms:

| Platform | Purpose |
|---|---|
| [Vercel](https://vercel.com/) | Frontend Hosting |
| [Render](https://render.com/) | Backend Hosting |
| [MongoDB Atlas](https://www.mongodb.com/atlas) | Database Hosting |

Configure the deployed frontend URL in `FRONTEND_URL` and `CORS_ORIGIN` on the backend.

Add all environment variables through your hosting provider's dashboard. Never commit production secrets.

---

## 🎯 Internship Information

- **Organization:** OASIS INFOBYTE
- **Domain:** Web Development & Designing
- **Level:** Level 3
- **Task:** Task 1 – Pizza Delivery Full-Stack Application

This project demonstrates full-stack development, frontend design, backend API development, database integration, authentication, and payment integration.

---

## 👨‍💻 Developer

**Raj Vardhan Singh**

- **GitHub:** [Raj226295](https://github.com/Raj226295)
- **LinkedIn:** [Raj Vardhan Singh](https://linkedin.com/in/raj-vardhan-singh-89178431a/)

---

## 📄 License

This project is developed for educational and internship purposes.

---

<p align="center">
  <strong>Made with ❤️ and 🍕 by Raj Vardhan Singh</strong>
</p>
