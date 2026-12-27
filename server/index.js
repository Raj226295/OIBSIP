import 'dotenv/config'
import crypto from 'node:crypto'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import mongoose from 'mongoose'
import rateLimit from 'express-rate-limit'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { Admin, Category, Customer, Order, Product, Review, Settings, Table, WaiterRequest, categoryNames } from './models.js'
import { attachCustomerIfSignedIn, requireAdmin, requireVerifiedCustomer, signCustomerToken, signToken } from './auth.js'
import { seedDatabase } from './seed.js'
import { sendAccountEmail } from './email.js'

const app = express()
const port = Number(process.env.PORT || 5000)
const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173,http://localhost:5174').split(',').map((origin) => origin.trim()).filter(Boolean)
app.disable('x-powered-by')
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }))
app.use(cors({ origin(origin, callback) { if (!origin || allowedOrigins.includes(origin)) return callback(null, true); callback(new Error('This website origin is not allowed.')) } }))
app.use(express.json({ limit: '8mb' }))

const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-8', legacyHeaders: false, message: { message: 'Too many sign-in attempts. Please try again later.' } })
const orderLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 40, standardHeaders: 'draft-8', legacyHeaders: false, message: { message: 'Too many orders from this connection. Please contact the restaurant.' } })
const reviewLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false, message: { message: 'Too many reviews submitted. Please try again later.' } })
const waiterLimiter = rateLimit({ windowMs: 10 * 60 * 1000, limit: 8, standardHeaders: 'draft-8', legacyHeaders: false, message: { message: 'Please wait before sending another waiter request.' } })
const customerAuthLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 12, standardHeaders: 'draft-8', legacyHeaders: false, message: { message: 'Too many account requests. Please wait a little and try again.' } })
const productInput = z.object({
  name: z.string().trim().min(2).max(100), category: z.enum(categoryNames), price: z.coerce.number().finite().min(1), basePrice: z.coerce.number().finite().min(1).optional(),
  description: z.string().max(1200).optional().default(''), detailDescription: z.string().max(4000).optional().default(''), image: z.string().max(7_000_000).optional().default(''),
  oldPrice: z.coerce.number().min(0).nullable().optional(), discount: z.coerce.number().min(0).max(99).optional().default(0), off: z.string().max(30).optional().default(''), created: z.coerce.number().optional(), imageAlt: z.string().max(200).optional().default(''),
  gallery: z.array(z.string().max(7_000_000)).max(8).optional().default([]), active: z.boolean().optional().default(true), available: z.boolean().optional().default(true),
  featured: z.boolean().optional().default(false), popular: z.boolean().optional().default(false), tag: z.string().max(40).optional().default(''), spiceLevel: z.coerce.number().int().min(0).max(3).optional().default(0),
  rating: z.coerce.number().min(0).max(5).optional().default(4.5), reviewCount: z.coerce.number().int().min(0).optional().default(0), sizes: z.record(z.string(), z.coerce.number().min(0)).optional(),
  crusts: z.record(z.string(), z.coerce.number().min(0)).optional(), extraToppings: z.record(z.string(), z.coerce.number().min(0)).optional(),
}).strict()
const loginInput = z.object({ email: z.string().email().max(254), password: z.string().min(1).max(200) })
const customerRegisterInput = z.object({ fullName: z.string().trim().min(2).max(100), email: z.string().email().max(254), phone: z.string().trim().regex(/^\+?[0-9\s()-]{8,20}$/), password: z.string().regex(/^\d{8}$/) }).strict()
const customerPasswordInput = z.string().regex(/^\d{8}$/)
const orderInput = z.object({
  orderType: z.enum(['dine_in', 'delivery']).default('dine_in'), tableNumber: z.union([z.string(), z.number()]).optional(),
  items: z.array(z.object({ id: z.union([z.string(), z.number()]), quantity: z.coerce.number().int().min(1).max(50), name: z.string().max(100).optional(), price: z.coerce.number().min(0).optional(), image: z.string().max(7_000_000).optional(), customization: z.record(z.string(), z.unknown()).nullable().optional() }).strict()).min(1).max(40),
  specialInstructions: z.string().max(1000).optional().default(''), paymentMethod: z.enum(['pay_at_counter', 'upi', 'payment_later']).default('pay_at_counter'),
  deliveryAddress: z.record(z.string(), z.unknown()).nullable().optional(), deliveryNotes: z.string().max(1000).optional().default(''),
  subtotal: z.coerce.number().min(0).optional(), tax: z.coerce.number().min(0).optional(), total: z.coerce.number().min(0).optional(), paymentStatus: z.enum(['pending', 'paid', 'failed']).optional(), orderStatus: z.enum(['placed', 'pending_payment']).optional(),
}).strict()
const tableInput = z.object({ number: z.string().trim().min(1).max(30), seats: z.coerce.number().int().min(1).max(50), status: z.enum(['Available', 'Occupied', 'Cleaning']).default('Available') }).strict()

const jsonProduct = (product) => {
  const row = product.toObject ? product.toObject() : product
  const id = row.legacyNumericId ?? row._id?.toString() ?? row.id
  return { ...row, id, _id: row._id?.toString(), veg: row.category === 'Veg Pizza' }
}
const jsonOrder = (order) => { const row = order.toObject ? order.toObject() : order; const { cancellationTokenHash: _cancellationTokenHash, ...safe } = row; return { ...safe, id: row.orderId } }
const asyncRoute = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next)
async function sendVerificationEmail(customer) {
  const token = crypto.randomBytes(32).toString('hex')
  customer.emailVerificationTokenHash = crypto.createHash('sha256').update(token).digest('hex')
  customer.emailVerificationExpiresAt = new Date(Date.now() + 60 * 60 * 1000)
  customer.emailVerificationSentAt = undefined
  await customer.save()
  try {
    const verifyUrl = new URL('/verify-email', process.env.FRONTEND_URL || 'http://localhost:5174')
    verifyUrl.searchParams.set('token', token)
    await sendAccountEmail({ to: customer.email, subject: 'Verify your Tasty Bites account', heading: `Welcome, ${customer.fullName}!`, message: 'Your account is ready. Confirm your email address using the link below. You can already browse the menu and use your account.', actionLabel: 'Verify Email Address', actionUrl: verifyUrl.href, expiry: 'This verification link expires in 1 hour.' })
    customer.emailVerificationSentAt = new Date()
    await customer.save()
    return true
  } catch (error) {
    console.warn(`Customer verification email was not sent: ${error.message}`)
    return false
  }
}
async function findProduct(id) {
  if (/^\d+$/.test(id)) return Product.findOne({ legacyNumericId: Number(id) })
  if (/^[a-f\d]{24}$/i.test(id)) return Product.findById(id)
  return Product.findOne({ seedKey: id })
}
async function reviewSummary(productId) {
  const rows = await Review.aggregate([{ $match: { productId } }, { $group: { _id: '$rating', count: { $sum: 1 } } }])
  const count = rows.reduce((sum, row) => sum + row.count, 0)
  return { count, average: count ? Number((rows.reduce((sum, row) => sum + row._id * row.count, 0) / count).toFixed(1)) : 0, distribution: Object.fromEntries([1, 2, 3, 4, 5].map((rating) => [rating, rows.find((row) => row._id === rating)?.count || 0])) }
}

app.get('/api/health', (req, res) => res.json({ ok: true, database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' }))

app.post('/api/auth/login', loginLimiter, asyncRoute(async (req, res) => {
  const input = loginInput.safeParse(req.body)
  if (!input.success) return res.status(400).json({ message: 'Enter a valid email and password.' })
  const email = input.data.email.toLowerCase()
  const admin = await Admin.findOne({ email, active: true })
  if (admin) {
    if (!(await bcrypt.compare(input.data.password, admin.passwordHash))) return res.status(401).json({ message: 'Email or password is incorrect.' })
    admin.lastLoginAt = new Date()
    await admin.save()
    return res.json({ role: 'admin', token: signToken(admin), admin: { id: admin.id, email: admin.email, name: admin.name, role: admin.role } })
  }
  const customer = await Customer.findOne({ email, active: true })
  if (!customer || !(await bcrypt.compare(input.data.password, customer.passwordHash))) return res.status(401).json({ message: 'Email or password is incorrect.' })
  if (!customer.emailVerificationSentAt) await sendVerificationEmail(customer)
  customer.lastLoginAt = new Date()
  await customer.save()
  res.json({ role: 'customer', token: signCustomerToken(customer), user: { id: customer.id, fullName: customer.fullName, email: customer.email, phone: customer.phone, role: customer.role, emailVerified: Boolean(customer.emailVerifiedAt), createdAt: customer.createdAt } })
}))
app.get('/api/auth/me', requireAdmin, asyncRoute(async (req, res) => {
  const admin = await Admin.findById(req.admin.id).select('email name role')
  res.json({ admin })
}))
app.post('/api/auth/customer/register', customerAuthLimiter, asyncRoute(async (req, res) => {
  const input = customerRegisterInput.safeParse(req.body)
  if (!input.success) return res.status(400).json({ message: 'Enter your name, a valid email and phone, and an 8-digit password.' })
  const email = input.data.email.toLowerCase()
  let customer = await Customer.findOne({ email })
  if (customer?.emailVerifiedAt) return res.status(409).json({ message: 'An account with this email already exists. Sign in or request a password reset.' })
  const accountFields = { fullName: input.data.fullName, email, phone: input.data.phone, passwordHash: await bcrypt.hash(input.data.password, 12), role: 'customer', active: true, emailVerifiedAt: customer?.emailVerifiedAt || null, emailVerificationTokenHash: customer?.emailVerificationTokenHash || '', emailVerificationExpiresAt: customer?.emailVerificationExpiresAt, emailVerificationSentAt: customer?.emailVerificationSentAt }
  if (customer) { Object.assign(customer, accountFields); await customer.save() }
  else customer = await Customer.create(accountFields)
  const emailSent = await sendVerificationEmail(customer)
  customer.lastLoginAt = new Date()
  await customer.save()
  res.status(201).json({ created: true, emailSent, email: customer.email, token: signCustomerToken(customer), user: { id: customer.id, fullName: customer.fullName, email: customer.email, phone: customer.phone, role: customer.role, emailVerified: Boolean(customer.emailVerifiedAt), createdAt: customer.createdAt } })
}))
app.post('/api/auth/customer/verify-email', customerAuthLimiter, asyncRoute(async (req, res) => {
  const parsed = z.object({ token: z.string().min(40).max(200) }).strict().safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ message: 'This verification link is invalid or expired.' })
  const tokenHash = crypto.createHash('sha256').update(parsed.data.token).digest('hex')
  const customer = await Customer.findOne({ emailVerificationTokenHash: tokenHash, emailVerificationExpiresAt: { $gt: new Date() } })
  if (!customer) return res.status(400).json({ message: 'This verification link is invalid or expired. Request a new one and try again.' })
  customer.emailVerifiedAt = new Date()
  customer.emailVerificationTokenHash = ''
  customer.emailVerificationExpiresAt = undefined
  customer.emailVerificationSentAt = customer.emailVerificationSentAt || new Date()
  await customer.save()
  res.json({ verified: true, token: signCustomerToken(customer), user: { id: customer.id, fullName: customer.fullName, email: customer.email, phone: customer.phone, role: customer.role, emailVerified: Boolean(customer.emailVerifiedAt), createdAt: customer.createdAt }, message: 'Email verified. Opening your account now.' })
}))
app.post('/api/auth/customer/resend-verification', customerAuthLimiter, asyncRoute(async (req, res) => {
  const parsed = z.object({ email: z.string().email().max(254) }).strict().safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ message: 'Enter a valid email address.' })
  const customer = await Customer.findOne({ email: parsed.data.email.toLowerCase(), emailVerifiedAt: null, active: true })
  if (customer) {
    const token = crypto.randomBytes(32).toString('hex')
    customer.emailVerificationTokenHash = crypto.createHash('sha256').update(token).digest('hex')
    customer.emailVerificationExpiresAt = new Date(Date.now() + 60 * 60 * 1000)
    await customer.save()
    const verifyUrl = new URL('/verify-email', process.env.FRONTEND_URL || 'http://localhost:5174')
    verifyUrl.searchParams.set('token', token)
    try { await sendAccountEmail({ to: customer.email, subject: 'Verify your Tasty Bites account', heading: 'Verify your email address', message: `Hi ${customer.fullName}, use this link to confirm your email address.`, actionLabel: 'Verify Email', actionUrl: verifyUrl.href, expiry: 'This link expires in 1 hour.' }); customer.emailVerificationSentAt = new Date(); await customer.save() }
    catch (error) { if (process.env.NODE_ENV === 'production') console.error(`Verification email could not be sent: ${error.message}`); else return res.json({ sent: true, message: 'Open the local verification link below.', developmentLink: verifyUrl.href }) }
  }
  res.json({ sent: true, message: 'If an unverified account exists for that address, a verification email is on its way.' })
}))
app.post('/api/auth/customer/login', customerAuthLimiter, asyncRoute(async (req, res) => {
  const input = loginInput.safeParse(req.body)
  if (!input.success) return res.status(400).json({ message: 'Enter a valid email and password.' })
  const customer = await Customer.findOne({ email: input.data.email.toLowerCase(), active: true })
  if (!customer || !(await bcrypt.compare(input.data.password, customer.passwordHash))) return res.status(401).json({ message: 'Email or password is incorrect.' })
  if (!customer.emailVerificationSentAt) await sendVerificationEmail(customer)
  customer.lastLoginAt = new Date()
  await customer.save()
  res.json({ token: signCustomerToken(customer), user: { id: customer.id, fullName: customer.fullName, email: customer.email, phone: customer.phone, role: customer.role, emailVerified: Boolean(customer.emailVerifiedAt), createdAt: customer.createdAt } })
}))
app.get('/api/auth/customer/me', requireVerifiedCustomer, asyncRoute(async (req, res) => {
  const orderCount = await Order.countDocuments({ customerId: req.customer._id })
  res.json({ user: { id: req.customer.id, fullName: req.customer.fullName, email: req.customer.email, phone: req.customer.phone, role: req.customer.role, emailVerified: Boolean(req.customer.emailVerifiedAt), createdAt: req.customer.createdAt, orderCount } })
}))
app.patch('/api/auth/customer/me', requireVerifiedCustomer, asyncRoute(async (req, res) => {
  const parsed = z.object({ fullName: z.string().trim().min(2).max(100), phone: z.string().trim().regex(/^\+?[0-9\s()-]{8,20}$/) }).strict().safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ message: 'Enter a valid name and phone number.' })
  req.customer.fullName = parsed.data.fullName
  req.customer.phone = parsed.data.phone
  await req.customer.save()
  const orderCount = await Order.countDocuments({ customerId: req.customer._id })
  res.json({ user: { id: req.customer.id, fullName: req.customer.fullName, email: req.customer.email, phone: req.customer.phone, role: req.customer.role, emailVerified: Boolean(req.customer.emailVerifiedAt), createdAt: req.customer.createdAt, orderCount } })
}))
app.get('/api/customer/orders', requireVerifiedCustomer, asyncRoute(async (req, res) => {
  const rows = await Order.find({ customerId: req.customer._id }).select('-cancellationTokenHash').sort({ createdAt: -1 }).limit(100).lean()
  res.json({ orders: rows.map((order) => ({ ...jsonOrder(order), cancellationToken: undefined })) })
}))
app.post('/api/auth/customer/forgot-password', customerAuthLimiter, asyncRoute(async (req, res) => {
  const parsed = z.object({ email: z.string().email().max(254) }).strict().safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ message: 'Enter a valid email address.' })
  const customer = await Customer.findOne({ email: parsed.data.email.toLowerCase(), emailVerifiedAt: { $ne: null }, active: true })
  if (customer) {
    const token = crypto.randomBytes(32).toString('hex')
    customer.passwordResetTokenHash = crypto.createHash('sha256').update(token).digest('hex')
    customer.passwordResetExpiresAt = new Date(Date.now() + 30 * 60 * 1000)
    await customer.save()
    const requestOrigin = req.get('origin')
    const resetOrigin = requestOrigin && allowedOrigins.includes(requestOrigin)
      ? requestOrigin
      : (process.env.FRONTEND_URL || allowedOrigins[0] || 'http://localhost:5173')
    const resetUrl = new URL('/reset-password', resetOrigin)
    resetUrl.searchParams.set('token', token)
    try {
      await sendAccountEmail({ to: customer.email, subject: 'Reset your Tasty Bites password', heading: 'Reset your password', message: `Hi ${customer.fullName}, use this secure link to choose a new password.`, actionLabel: 'Reset Password', actionUrl: resetUrl.href, expiry: 'This link expires in 30 minutes.' })
    } catch (error) {
      if (process.env.NODE_ENV !== 'production') return res.json({ sent: false, message: 'Email could not be delivered right now. You can still reset your password from this local link.', developmentLink: resetUrl.href })
      customer.passwordResetTokenHash = ''
      customer.passwordResetExpiresAt = undefined
      await customer.save()
      console.error(`Password reset email could not be sent: ${error.message}`)
      return res.status(503).json({ message: 'We could not send the password reset email right now. Please try again shortly.' })
    }
  }
  res.json({ sent: true, message: 'If a verified account exists for that address, a password reset link is on its way.' })
}))
app.post('/api/auth/customer/reset-password', customerAuthLimiter, asyncRoute(async (req, res) => {
  const parsed = z.object({ token: z.string().min(40).max(200), password: customerPasswordInput }).strict().safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ message: 'Use an 8-digit password.' })
  const tokenHash = crypto.createHash('sha256').update(parsed.data.token).digest('hex')
  const customer = await Customer.findOne({ passwordResetTokenHash: tokenHash, passwordResetExpiresAt: { $gt: new Date() }, active: true })
  if (!customer) return res.status(400).json({ message: 'This password reset link is invalid or expired. Request another link.' })
  customer.passwordHash = await bcrypt.hash(parsed.data.password, 12)
  customer.passwordResetTokenHash = ''
  customer.passwordResetExpiresAt = undefined
  await customer.save()
  res.json({ reset: true, message: 'Your password has been changed. Sign in with your new password.' })
}))

app.get('/api/categories', asyncRoute(async (req, res) => {
  const rows = await Category.find({ active: true, name: { $in: categoryNames } }).sort({ displayOrder: 1 }).lean()
  res.json({ categories: rows })
}))
app.get('/api/products', (req, res, next) => req.query.includeInactive === 'true' ? requireAdmin(req, res, next) : next(), asyncRoute(async (req, res) => {
  const filter = {}
  if (req.query.category && req.query.category !== 'All') {
    if (!categoryNames.includes(req.query.category)) return res.status(400).json({ message: 'Choose Veg Pizza or Non-Veg Pizza.' })
    filter.category = req.query.category
  }
  if (req.query.includeInactive !== 'true') filter.active = true
  if (req.query.search) {
    const escaped = String(req.query.search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    filter.$or = [{ name: { $regex: escaped.slice(0, 80), $options: 'i' } }, { description: { $regex: escaped.slice(0, 160), $options: 'i' } }]
  }
  const rows = await Product.find(filter).sort({ featured: -1, name: 1 }).limit(250)
  res.json({ products: rows.map(jsonProduct) })
}))
app.get('/api/products/:id', asyncRoute(async (req, res) => {
  const product = await findProduct(req.params.id)
  if (!product || !product.active) return res.status(404).json({ message: 'Pizza not found.' })
  res.json({ product: jsonProduct(product) })
}))
app.get('/api/products/:id/reviews', asyncRoute(async (req, res) => {
  const product = await findProduct(req.params.id)
  if (!product || !product.active) return res.status(404).json({ message: 'Pizza not found.' })
  const limit = Math.min(20, Math.max(1, Number(req.query.limit) || 2))
  const offset = Math.max(0, Number(req.query.offset) || 0)
  const filter = { productId: product._id }
  const sort = req.query.sort === 'highest' ? { rating: -1, createdAt: -1 } : { createdAt: -1 }
  const [reviews, count, summaryRows] = await Promise.all([Review.find(filter).sort(sort).skip(offset).limit(limit).lean(), Review.countDocuments(filter), Review.aggregate([{ $match: { productId: product._id } }, { $group: { _id: '$rating', count: { $sum: 1 } } }])])
  const distribution = Object.fromEntries([1, 2, 3, 4, 5].map((rating) => [rating, summaryRows.find((row) => row._id === rating)?.count || 0]))
  res.json({ reviews: reviews.map((review) => ({ ...review, id: String(review._id) })), total: count, hasMore: offset + reviews.length < count, summary: { count, average: count ? Number((summaryRows.reduce((sum, row) => sum + row._id * row.count, 0) / count).toFixed(1)) : 0, distribution } })
}))
app.post('/api/products/:id/reviews', reviewLimiter, asyncRoute(async (req, res) => {
  const product = await findProduct(req.params.id)
  if (!product || !product.active) return res.status(404).json({ message: 'Pizza not found.' })
  const input = z.object({ name: z.string().trim().min(2).max(100), rating: z.coerce.number().int().min(1).max(5), comment: z.string().trim().min(3).max(3000), photoUrl: z.string().max(700000).optional().default('') }).strict().safeParse(req.body)
  if (!input.success) return res.status(400).json({ message: input.error.issues[0]?.message || 'Review details are invalid.' })
  const idempotencyKey = String(req.get('Idempotency-Key') || '').slice(0, 160) || undefined
  if (idempotencyKey) {
    const existing = await Review.findOne({ idempotencyKey })
    if (existing) return res.status(200).json({ review: { ...existing.toObject(), id: existing.id }, summary: await reviewSummary(product._id) })
  }
  const review = await Review.create({ ...input.data, productId: product._id, idempotencyKey })
  const summary = await reviewSummary(product._id)
  await Product.updateOne({ _id: product._id }, { $set: { rating: summary.average || 0, reviewCount: summary.count } })
  res.status(201).json({ review: { ...review.toObject(), id: review.id }, summary })
}))
app.post('/api/waiter-requests', waiterLimiter, asyncRoute(async (req, res) => {
  const input = z.object({ tableId: z.union([z.string(), z.number()]).transform(String).pipe(z.string().trim().min(1).max(30)) }).strict().safeParse(req.body)
  if (!input.success) return res.status(400).json({ message: 'A valid table QR code is required.' })
  const table = await Table.findOne({ number: input.data.tableId }) || (/^[a-f\d]{24}$/i.test(input.data.tableId) ? await Table.findById(input.data.tableId) : null)
  if (!table) return res.status(404).json({ message: 'That table could not be found. Please reopen this menu from its table QR code.' })
  const request = await WaiterRequest.create({ tableNumber: table.number })
  res.status(201).json({ request: { id: request.id, tableNumber: request.tableNumber, status: request.status, createdAt: request.createdAt } })
}))
app.post('/api/admin/products', requireAdmin, asyncRoute(async (req, res) => {
  const input = productInput.safeParse(req.body)
  if (!input.success) return res.status(400).json({ message: input.error.issues[0]?.message || 'Product details are invalid.' })
  const product = await Product.create({ ...input.data, veg: input.data.category === 'Veg Pizza' })
  res.status(201).json({ product: jsonProduct(product) })
}))
app.get('/api/admin/tables', requireAdmin, asyncRoute(async (req, res) => {
  const tables = await Table.find().sort({ number: 1 }).lean()
  res.json({ tables: tables.map((table) => ({ ...table, id: table._id.toString(), _id: table._id.toString() })) })
}))
app.post('/api/admin/tables', requireAdmin, asyncRoute(async (req, res) => {
  const input = tableInput.safeParse(req.body)
  if (!input.success) return res.status(400).json({ message: input.error.issues[0]?.message || 'Table details are invalid.' })
  const table = await Table.create(input.data)
  res.status(201).json({ table: { ...table.toObject(), id: table.id, _id: table.id } })
}))
app.put('/api/admin/tables/:id', requireAdmin, asyncRoute(async (req, res) => {
  const input = tableInput.safeParse(req.body)
  if (!input.success) return res.status(400).json({ message: input.error.issues[0]?.message || 'Table details are invalid.' })
  const table = await Table.findByIdAndUpdate(req.params.id, input.data, { new: true, runValidators: true })
  if (!table) return res.status(404).json({ message: 'Table not found.' })
  res.json({ table: { ...table.toObject(), id: table.id, _id: table.id } })
}))
app.delete('/api/admin/tables/:id', requireAdmin, asyncRoute(async (req, res) => {
  const table = await Table.findByIdAndDelete(req.params.id)
  if (!table) return res.status(404).json({ message: 'Table not found.' })
  res.json({ deleted: true })
}))
app.get('/api/admin/settings', requireAdmin, asyncRoute(async (req, res) => {
  const settings = await Settings.findOne({ key: 'restaurant' }).lean()
  res.json({ settings: settings?.value || null })
}))
app.put('/api/admin/settings', requireAdmin, asyncRoute(async (req, res) => {
  const settings = z.record(z.string(), z.unknown()).safeParse(req.body)
  if (!settings.success) return res.status(400).json({ message: 'Settings data is invalid.' })
  const result = await Settings.findOneAndUpdate({ key: 'restaurant' }, { $set: { value: settings.data } }, { upsert: true, new: true, runValidators: true })
  res.json({ settings: result.value })
}))
app.post('/api/admin/reset', requireAdmin, asyncRoute(async (req, res) => {
  await Promise.all([Order.deleteMany({}), Review.deleteMany({}), WaiterRequest.deleteMany({}), Product.deleteMany({}), Table.deleteMany({}), Settings.deleteMany({}), Category.deleteMany({})])
  await seedDatabase()
  res.json({ reset: true })
}))
app.put('/api/admin/products/:id', requireAdmin, asyncRoute(async (req, res) => {
  const input = productInput.partial().safeParse(req.body)
  if (!input.success) return res.status(400).json({ message: input.error.issues[0]?.message || 'Product details are invalid.' })
  const update = { ...input.data }
  if (update.category) update.veg = update.category === 'Veg Pizza'
  const product = await Product.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true })
  if (!product) return res.status(404).json({ message: 'Pizza not found.' })
  res.json({ product: jsonProduct(product) })
}))
app.delete('/api/admin/products/:id', requireAdmin, asyncRoute(async (req, res) => {
  const product = await Product.findByIdAndDelete(req.params.id)
  if (!product) return res.status(404).json({ message: 'Pizza not found.' })
  res.json({ deleted: true, id: product.id })
}))

app.post('/api/orders', orderLimiter, attachCustomerIfSignedIn, asyncRoute(async (req, res) => {
  const input = orderInput.safeParse(req.body)
  if (!input.success) return res.status(400).json({ message: input.error.issues[0]?.message || 'Order details are invalid.' })
  const razorpayReady = Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET)
  if (input.data.paymentMethod === 'upi' && !razorpayReady && !process.env.PAYMENT_QR_URL) return res.status(503).json({ message: 'Online payment is not configured. Add Razorpay test credentials or choose pay at counter.' })
  const idempotencyKey = String(req.get('Idempotency-Key') || '').trim().slice(0, 160) || undefined
  if (idempotencyKey) {
    const existing = await Order.findOne({ idempotencyKey })
    if (existing) {
      const cancellationToken = crypto.createHash('sha256').update(idempotencyKey).digest('hex') === existing.cancellationTokenHash ? idempotencyKey : undefined
      return res.status(200).json({ ...jsonOrder(existing), orderId: existing.orderId, cancellationToken, duplicate: true, ...(existing.razorpayOrderId ? { provider: 'razorpay', keyId: process.env.RAZORPAY_KEY_ID, razorpayOrderId: existing.razorpayOrderId, razorpayAmount: Math.round(existing.total * 100), currency: 'INR' } : {}) })
    }
  }
  const orderItems = []
  for (const item of input.data.items) {
    const product = await findProduct(String(item.id))
    if (!product || product.active === false || product.available === false) return res.status(409).json({ message: `${product?.name || 'A selected pizza'} is currently unavailable.` })
    const customization = item.customization || null
    let unitPrice = Number(product.price)
    if (customization) {
      const size = String(customization.size || '')
      const crust = String(customization.crust || '')
      if (size && product.sizes?.[size] == null) return res.status(400).json({ message: `Invalid size selected for ${product.name}.` })
      if (crust && product.crusts?.[crust] == null) return res.status(400).json({ message: `Invalid crust selected for ${product.name}.` })
      unitPrice += Number(product.sizes?.[size] || 0) + Number(product.crusts?.[crust] || 0)
      const toppings = Array.isArray(customization.toppings) ? customization.toppings : []
      for (const topping of toppings) {
        if (product.extraToppings?.[topping] == null) return res.status(400).json({ message: `Invalid topping selected for ${product.name}.` })
        unitPrice += Number(product.extraToppings[topping])
      }
    }
    orderItems.push({ productId: product._id, id: String(product.legacyNumericId ?? product._id), name: product.name, quantity: item.quantity, price: unitPrice, image: product.image, customization })
  }
  const subtotal = orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const deliveryFee = input.data.orderType === 'delivery' ? Number(process.env.DELIVERY_FEE || 0) : 0
  const tax = Math.round(subtotal * Number(process.env.TAX_RATE || 0.05))
  const orderId = `TB${Date.now().toString().slice(-8)}${crypto.randomInt(10, 99)}`
  const pendingPayment = input.data.paymentMethod === 'upi'
  let razorpayOrder = null
  if (pendingPayment && razorpayReady) {
    const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64')
    const response = await fetch('https://api.razorpay.com/v1/orders', { method: 'POST', headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ amount: Math.round((subtotal + deliveryFee + tax) * 100), currency: 'INR', receipt: orderId, notes: { appOrderId: orderId } }), signal: AbortSignal.timeout(12000) })
    const result = await response.json().catch(() => ({}))
    if (!response.ok || !result.id) {
      if (response.status === 401) return res.status(502).json({ message: 'Razorpay rejected the API credentials. Check that the Key ID and Key Secret are a matching pair from the same Test or Live mode, then restart the server.' })
      return res.status(502).json({ message: result.error?.description || 'Razorpay could not create the payment order. Check the API credentials and try again.' })
    }
    razorpayOrder = result
  }
  const cancellationToken = idempotencyKey || crypto.randomBytes(32).toString('hex')
  const order = await Order.create({ customerId: req.customer?._id, orderId, idempotencyKey, cancellationTokenHash: crypto.createHash('sha256').update(cancellationToken).digest('hex'), orderType: input.data.orderType, tableNumber: String(input.data.tableNumber || '').slice(0, 30), items: orderItems, subtotal, deliveryFee, tax, total: subtotal + deliveryFee + tax, specialInstructions: input.data.specialInstructions, paymentMethod: input.data.paymentMethod, paymentStatus: 'pending', orderStatus: pendingPayment ? 'pending_payment' : 'placed', deliveryAddress: input.data.deliveryAddress || null, deliveryNotes: input.data.deliveryNotes, razorpayOrderId: razorpayOrder?.id || '' })
  res.status(201).json({ ...jsonOrder(order), cancellationToken, ...(razorpayOrder ? { provider: 'razorpay', keyId: process.env.RAZORPAY_KEY_ID, razorpayOrderId: razorpayOrder.id, razorpayAmount: razorpayOrder.amount, currency: razorpayOrder.currency } : { qrCodeUrl: process.env.PAYMENT_QR_URL || undefined }) })
}))
app.get('/api/admin/orders', requireAdmin, asyncRoute(async (req, res) => {
  const limit = Math.min(250, Math.max(1, Number(req.query.limit || 100)))
  const rows = await Order.find().select('-cancellationTokenHash').sort({ createdAt: -1 }).limit(limit).lean()
  const accountIds = [...new Set(rows.map((order) => String(order.customerId || '')).filter(Boolean))]
  const accounts = await Customer.find({ _id: { $in: accountIds } }).select('_id fullName email phone').lean()
  const accountsById = new Map(accounts.map((account) => [String(account._id), { fullName: account.fullName, email: account.email, phone: account.phone }]))
  res.json({ orders: rows.map((order) => ({ ...order, id: order.orderId, customer: accountsById.get(String(order.customerId || '')) || null })) })
}))
app.get('/api/admin/customers', requireAdmin, asyncRoute(async (req, res) => {
  const accounts = await Customer.find().select('_id fullName email phone active emailVerifiedAt createdAt lastLoginAt').sort({ createdAt: -1 }).limit(1000).lean()
  const customerIds = accounts.map((customer) => customer._id)
  const orders = await Order.find({ customerId: { $in: customerIds } }).select('-cancellationTokenHash').sort({ createdAt: -1 }).limit(5000).lean()
  const ordersByCustomer = new Map()
  for (const order of orders) {
    const key = String(order.customerId)
    const history = ordersByCustomer.get(key) || []
    history.push({ id: order.orderId, orderId: order.orderId, orderType: order.orderType, type: order.orderType === 'delivery' ? 'Home Delivery' : 'Dine-in', place: order.orderType === 'delivery' ? [order.deliveryAddress?.house, order.deliveryAddress?.street, order.deliveryAddress?.city, order.deliveryAddress?.pincode].filter(Boolean).join(', ') : `Table ${order.tableNumber || '—'}`, deliveryAddress: order.deliveryAddress, items: order.items.map((item) => `${item.quantity} × ${item.name}`).join(', '), total: order.total, status: order.orderStatus, createdAt: order.createdAt })
    ordersByCustomer.set(key, history)
  }
  res.json({ customers: accounts.map((customer) => ({ id: String(customer._id), name: customer.fullName, fullName: customer.fullName, email: customer.email, phone: customer.phone, status: !customer.active ? 'Inactive' : customer.emailVerifiedAt ? 'Active' : 'New', emailVerified: Boolean(customer.emailVerifiedAt), joined: customer.createdAt, lastLoginAt: customer.lastLoginAt || null, orders: ordersByCustomer.get(String(customer._id)) || [] })) })
}))
app.get('/api/admin/waiter-requests', requireAdmin, asyncRoute(async (req, res) => {
  const rows = await WaiterRequest.find().sort({ createdAt: -1 }).limit(250).lean()
  res.json({ requests: rows.map((row) => ({ ...row, id: String(row._id) })) })
}))
app.patch('/api/admin/waiter-requests/:id', requireAdmin, asyncRoute(async (req, res) => {
  const input = z.object({ status: z.enum(['pending', 'acknowledged', 'completed', 'cancelled']) }).strict().safeParse(req.body)
  if (!input.success) return res.status(400).json({ message: 'Choose a valid waiter request status.' })
  const request = await WaiterRequest.findByIdAndUpdate(req.params.id, input.data, { new: true, runValidators: true })
  if (!request) return res.status(404).json({ message: 'Waiter request not found.' })
  res.json({ request: { ...request.toObject(), id: request.id } })
}))
app.get('/api/admin/payments', requireAdmin, asyncRoute(async (req, res) => {
  const orders = await Order.find().sort({ createdAt: -1 }).limit(250).lean()
  const accountIds = [...new Set(orders.map((order) => String(order.customerId || '')).filter(Boolean))]
  const accounts = await Customer.find({ _id: { $in: accountIds } }).select('_id fullName email phone').lean()
  const accountsById = new Map(accounts.map((account) => [String(account._id), account]))
  const payments = orders.map((order) => { const account = accountsById.get(String(order.customerId || '')); return { id: order.orderId, orderId: order.orderId, name: order.deliveryAddress?.fullName || account?.fullName || (order.orderType === 'dine_in' ? `Table ${order.tableNumber || '—'}` : 'Delivery customer'), phone: order.deliveryAddress?.phone || account?.phone || '', email: account?.email || '', amount: order.total, method: ({ upi: 'UPI', pay_at_counter: 'Cash', payment_later: 'Cash' })[order.paymentMethod] || 'Other', status: ({ pending: 'Pending', paid: 'Success', failed: 'Failed', refunded: 'Refunded' })[order.paymentStatus] || 'Pending', orderStatus: order.orderStatus, cancelReason: order.cancelReason || '', cancelledAt: order.cancelledAt || null, time: new Date(order.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }), createdAt: order.createdAt, ref: order.paymentReference || '—', items: order.items.map((item) => `${item.name} × ${item.quantity}`).join(', ') } })
  res.json({ payments })
}))
app.patch('/api/admin/orders/:orderId', requireAdmin, asyncRoute(async (req, res) => {
  const patch = z.object({ orderStatus: z.enum(['placed', 'pending_payment', 'accepted', 'preparing', 'ready_to_serve', 'out_for_delivery', 'delivered', 'completed', 'cancelled']).optional(), paymentStatus: z.enum(['pending', 'paid', 'failed', 'refunded']).optional(), cancelReason: z.string().max(500).optional(), rider: z.string().max(120).optional(), adminDisplayItems: z.string().max(2000).optional(), subtotal: z.coerce.number().min(0).optional(), total: z.coerce.number().min(0).optional() }).strict().safeParse(req.body)
  if (!patch.success || !Object.keys(patch.data || {}).length) return res.status(400).json({ message: 'Provide a valid order or payment status.' })
  const update = { ...patch.data }
  if (update.orderStatus === 'cancelled') {
    update.cancelledAt = new Date()
    if (!update.cancelReason) update.cancelReason = 'Cancelled by restaurant'
  }
  const order = await Order.findOneAndUpdate({ orderId: req.params.orderId }, update, { new: true, runValidators: true })
  if (!order) return res.status(404).json({ message: 'Order not found.' })
  res.json({ order: jsonOrder(order) })
}))
app.post('/api/orders/:orderId/cancel', attachCustomerIfSignedIn, asyncRoute(async (req, res) => {
  const reason = z.object({ reason: z.string().trim().min(1).max(500) }).safeParse(req.body)
  if (!reason.success) return res.status(400).json({ message: 'A cancellation reason is required.' })
  const order = await Order.findOne({ orderId: req.params.orderId })
  if (!order) return res.status(404).json({ message: 'Order not found.' })
  const suppliedToken = String(req.get('X-Order-Token') || '')
  const isSignedInOwner = req.customer && order.customerId && String(req.customer._id) === String(order.customerId)
  const isGuestOwner = suppliedToken && order.cancellationTokenHash && crypto.timingSafeEqual(Buffer.from(crypto.createHash('sha256').update(suppliedToken).digest('hex')), Buffer.from(order.cancellationTokenHash))
  if (!isSignedInOwner && !isGuestOwner) return res.status(403).json({ message: 'We could not verify ownership of this order.' })
  if (order.orderStatus !== 'preparing') return res.status(409).json({ message: 'This order is no longer being prepared and cannot be cancelled.', orderStatus: order.orderStatus })
  order.orderStatus = 'cancelled'
  order.cancelReason = reason.data.reason
  order.cancelledAt = new Date()
  await order.save()
  res.json({ order: jsonOrder(order) })
}))
app.post('/api/payments/verify', asyncRoute(async (req, res) => {
  const input = z.object({ orderId: z.string().min(1).max(80), paymentReference: z.string().min(1).max(200).optional(), razorpayPaymentId: z.string().min(1).max(100).optional(), razorpayOrderId: z.string().min(1).max(100).optional(), razorpaySignature: z.string().min(1).max(200).optional(), tableNumber: z.union([z.string(), z.number()]).optional() }).strict().refine((data) => data.paymentReference || (data.razorpayPaymentId && data.razorpayOrderId && data.razorpaySignature), 'Payment verification details are incomplete.').safeParse(req.body)
  if (!input.success) return res.status(400).json({ message: 'Payment reference is invalid.' })
  if (input.data.razorpayPaymentId) {
    const { RAZORPAY_KEY_ID: keyId, RAZORPAY_KEY_SECRET: secret } = process.env
    if (!keyId || !secret) return res.status(503).json({ message: 'Razorpay test credentials are not configured on the backend.' })
    const order = await Order.findOne({ orderId: input.data.orderId })
    if (!order || !order.razorpayOrderId || order.razorpayOrderId !== input.data.razorpayOrderId) return res.status(404).json({ message: 'Razorpay order was not found.' })
    const expected = crypto.createHmac('sha256', secret).update(`${input.data.razorpayOrderId}|${input.data.razorpayPaymentId}`).digest()
    let provided
    try { provided = Buffer.from(input.data.razorpaySignature, 'hex') } catch { provided = Buffer.alloc(0) }
    if (provided.length !== expected.length || !crypto.timingSafeEqual(provided, expected)) return res.status(400).json({ message: 'Razorpay payment signature is invalid.' })
    const auth = Buffer.from(`${keyId}:${secret}`).toString('base64')
    const response = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(input.data.razorpayPaymentId)}`, { headers: { Authorization: `Basic ${auth}`, Accept: 'application/json' }, signal: AbortSignal.timeout(12000) })
    let payment = await response.json().catch(() => ({}))
    if (response.status === 401) return res.status(502).json({ verified: false, message: 'Razorpay rejected the API credentials. Check the matching Key ID and Key Secret in the same Test or Live mode, then restart the server.' })
    if (!response.ok || payment.order_id !== order.razorpayOrderId || Number(payment.amount) !== Math.round(order.total * 100)) return res.status(409).json({ verified: false, message: 'Razorpay has not confirmed this payment for the order amount.' })
    if (payment.status === 'authorized') {
      const captureResponse = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(input.data.razorpayPaymentId)}/capture`, { method: 'POST', headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ amount: payment.amount, currency: payment.currency || 'INR' }), signal: AbortSignal.timeout(12000) })
      payment = await captureResponse.json().catch(() => ({}))
      if (!captureResponse.ok) return res.status(409).json({ verified: false, message: payment.error?.description || 'Razorpay authorized the payment but could not capture it.' })
    }
    if (payment.status !== 'captured') return res.status(409).json({ verified: false, message: 'Razorpay has not confirmed a captured payment for this order amount yet.' })
    order.paymentStatus = 'paid'
    order.orderStatus = 'placed'
    order.paymentReference = input.data.razorpayPaymentId
    await order.save()
    return res.json({ verified: true, paymentStatus: 'paid', orderId: order.orderId, amount: order.total, orderStatus: order.orderStatus })
  }
  const verifyUrl = process.env.PAYMENT_PROVIDER_VERIFY_URL
  const apiKey = process.env.PAYMENT_PROVIDER_API_KEY
  if (!verifyUrl || !apiKey) return res.status(503).json({ message: 'Payment verification is not configured. Please ask the restaurant to confirm your payment.' })
  const order = await Order.findOne({ orderId: input.data.orderId })
  if (!order) return res.status(404).json({ message: 'Order not found.' })
  const response = await fetch(verifyUrl, { method: 'POST', headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ orderId: order.orderId, paymentReference: input.data.paymentReference, amount: order.total, currency: 'INR' }), signal: AbortSignal.timeout(10000) })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) return res.status(502).json({ message: 'The payment provider could not verify this payment.' })
  if (result.verified !== true || Number(result.amount) !== order.total) return res.status(409).json({ verified: false, message: 'Payment is not confirmed for this order amount.' })
  order.paymentStatus = 'paid'
  order.orderStatus = 'placed'
  order.paymentReference = input.data.paymentReference
  await order.save()
  res.json({ verified: true, paymentStatus: 'paid', orderId: order.orderId, amount: order.total })
}))

app.use('/api/admin', requireAdmin)
app.use((req, res) => res.status(404).json({ message: 'API route not found.' }))
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error)
  if (error?.code === 11000) return res.status(409).json({ message: 'This record already exists.' })
  if (error?.name === 'ValidationError' || error?.name === 'CastError') return res.status(400).json({ message: 'The submitted data is invalid.' })
  console.error(error)
  res.status(500).json({ message: 'Server error. Please try again.' })
})

async function migrateLegacyCategories() {
  await Product.collection.updateMany({ category: { $nin: categoryNames } }, [{ $set: { category: { $cond: [{ $eq: ['$veg', false] }, 'Non-Veg Pizza', 'Veg Pizza'] }, veg: { $ne: ['$veg', false] } } }])
  await Category.deleteMany({ name: { $nin: categoryNames } })
}

async function start() {
  const required = ['MONGODB_URI', 'JWT_SECRET', 'ADMIN_EMAIL', 'ADMIN_PASSWORD']
  const missing = required.filter((key) => !process.env[key])
  if (missing.length) throw new Error(`Missing required .env settings: ${missing.join(', ')}`)
  if (process.env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET must be at least 32 characters long.')
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 })
  await migrateLegacyCategories()
  await seedDatabase()
  app.listen(port, () => console.log(`Tasty Bites API listening at http://localhost:${port}`))
}

start().catch((error) => { console.error(`API startup failed: ${error.message}`); process.exit(1) })
