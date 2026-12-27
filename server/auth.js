import jwt from 'jsonwebtoken'
import { Admin, Customer } from './models.js'

export function signToken(admin) {
  return jwt.sign({ sub: admin.id, role: admin.role }, process.env.JWT_SECRET, { expiresIn: '12h', issuer: 'tasty-bites-api', audience: 'tasty-bites-admin' })
}

export function signCustomerToken(customer) {
  return jwt.sign({ sub: customer.id, role: 'customer' }, process.env.JWT_SECRET, { expiresIn: '7d', issuer: 'tasty-bites-api', audience: 'tasty-bites-customer' })
}

export async function requireAdmin(req, res, next) {
  try {
    const token = req.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1]
    if (!token) return res.status(401).json({ message: 'Admin sign-in is required.' })
    const payload = jwt.verify(token, process.env.JWT_SECRET, { issuer: 'tasty-bites-api', audience: 'tasty-bites-admin' })
    const admin = await Admin.findById(payload.sub).select('_id role active')
    if (!admin?.active || admin.role !== 'admin') return res.status(401).json({ message: 'Admin session is no longer valid.' })
    req.admin = admin
    next()
  } catch {
    res.status(401).json({ message: 'Admin session expired. Please sign in again.' })
  }
}

export async function requireVerifiedCustomer(req, res, next) {
  try {
    const token = req.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1]
    if (!token) return res.status(401).json({ message: 'Please sign in to continue.' })
    const payload = jwt.verify(token, process.env.JWT_SECRET, { issuer: 'tasty-bites-api', audience: 'tasty-bites-customer' })
    if (payload.role !== 'customer') return res.status(403).json({ message: 'Customer access is required.' })
    const customer = await Customer.findById(payload.sub).select('_id fullName email phone role active emailVerifiedAt')
    if (!customer?.active) return res.status(401).json({ message: 'Your account is no longer active.' })
    if (!customer.emailVerifiedAt) return res.status(403).json({ message: 'Verify your email before using account features.' })
    req.customer = customer
    next()
  } catch {
    res.status(401).json({ message: 'Your sign-in has expired. Please sign in again.' })
  }
}

export async function attachCustomerIfSignedIn(req, res, next) {
  try {
    const token = req.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1]
    if (!token) return next()
    const payload = jwt.verify(token, process.env.JWT_SECRET, { issuer: 'tasty-bites-api', audience: 'tasty-bites-customer' })
    if (payload.role !== 'customer') return next()
    const customer = await Customer.findById(payload.sub).select('_id active emailVerifiedAt')
    if (customer?.active && customer.emailVerifiedAt) req.customer = customer
    next()
  } catch {
    next()
  }
}
