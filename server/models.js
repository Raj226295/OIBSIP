import mongoose from 'mongoose'

const { Schema } = mongoose
const categories = ['Veg Pizza', 'Non-Veg Pizza']

const categorySchema = new Schema({
  name: { type: String, enum: categories, required: true, unique: true },
  description: { type: String, default: '' },
  iconName: { type: String, default: 'Pizza' },
  active: { type: Boolean, default: true },
  displayOrder: { type: Number, default: 1 },
}, { timestamps: true })

const productSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  category: { type: String, enum: categories, required: true, index: true },
  price: { type: Number, required: true, min: 1 },
  basePrice: { type: Number, min: 1 },
  oldPrice: { type: Number, min: 0, default: null },
  discount: { type: Number, min: 0, max: 99, default: 0 },
  off: { type: String, default: '' },
  created: { type: Number, default: () => Date.now() },
  imageAlt: { type: String, default: '' },
  description: { type: String, default: '', maxlength: 1200 },
  detailDescription: { type: String, default: '' },
  image: { type: String, default: '' },
  gallery: { type: [String], default: [] },
  active: { type: Boolean, default: true, index: true },
  available: { type: Boolean, default: true },
  featured: { type: Boolean, default: false },
  popular: { type: Boolean, default: false },
  tag: { type: String, default: '' },
  veg: { type: Boolean, required: true },
  spiceLevel: { type: Number, min: 0, max: 3, default: 0 },
  rating: { type: Number, min: 0, max: 5, default: 4.5 },
  reviewCount: { type: Number, min: 0, default: 0 },
  sizes: { type: Schema.Types.Mixed, default: () => ({ Regular: 0, Medium: 100, Large: 200 }) },
  crusts: { type: Schema.Types.Mixed, default: () => ({ 'Classic Hand Tossed': 0 }) },
  extraToppings: { type: Schema.Types.Mixed, default: () => ({}) },
  legacyNumericId: { type: Number, index: true, sparse: true },
  seedKey: { type: String, unique: true, sparse: true },
}, { timestamps: true, minimize: false })
productSchema.pre('validate', function validateCategoryDiet() {
  this.veg = this.category === 'Veg Pizza'
})

const orderItemSchema = new Schema({
  productId: { type: Schema.Types.ObjectId, ref: 'Product' },
  id: { type: String, required: true },
  name: { type: String, required: true },
  quantity: { type: Number, required: true, min: 1, max: 50 },
  price: { type: Number, required: true, min: 0 },
  image: { type: String, default: '' },
  customization: { type: Schema.Types.Mixed, default: null },
}, { _id: false })

const orderSchema = new Schema({
  customerId: { type: Schema.Types.ObjectId, ref: 'Customer', index: true },
  orderId: { type: String, required: true, unique: true, index: true },
  idempotencyKey: { type: String, unique: true, sparse: true, index: true },
  cancellationTokenHash: { type: String, default: '' },
  orderType: { type: String, enum: ['dine_in', 'delivery'], required: true },
  tableNumber: { type: String, default: '' },
  items: { type: [orderItemSchema], validate: (items) => items.length > 0 },
  adminDisplayItems: { type: String, default: '', maxlength: 2000 },
  subtotal: { type: Number, required: true, min: 0 },
  deliveryFee: { type: Number, default: 0, min: 0 },
  tax: { type: Number, required: true, min: 0 },
  total: { type: Number, required: true, min: 0 },
  specialInstructions: { type: String, default: '', maxlength: 1000 },
  paymentMethod: { type: String, enum: ['pay_at_counter', 'upi', 'payment_later'], default: 'pay_at_counter' },
  paymentStatus: { type: String, enum: ['pending', 'paid', 'failed', 'refunded'], default: 'pending' },
  paymentReference: { type: String, default: '' },
  razorpayOrderId: { type: String, default: '', index: true },
  orderStatus: { type: String, enum: ['placed', 'pending_payment', 'accepted', 'preparing', 'ready_to_serve', 'out_for_delivery', 'delivered', 'completed', 'cancelled'], default: 'placed', index: true },
  deliveryAddress: { type: Schema.Types.Mixed, default: null },
  deliveryNotes: { type: String, default: '', maxlength: 1000 },
  rider: { type: String, default: '' },
  cancelReason: { type: String, default: '' },
  cancelledAt: Date,
}, { timestamps: true })

const adminSchema = new Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  name: { type: String, default: 'Restaurant Admin' },
  role: { type: String, enum: ['admin'], default: 'admin' },
  active: { type: Boolean, default: true },
  lastLoginAt: Date,
}, { timestamps: true })

const customerSchema = new Schema({
  fullName: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
  phone: { type: String, required: true, trim: true, maxlength: 20 },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['customer'], default: 'customer', immutable: true },
  active: { type: Boolean, default: true },
  emailVerifiedAt: { type: Date, default: null },
  emailVerificationSentAt: Date,
  emailVerificationTokenHash: { type: String, default: '' },
  emailVerificationExpiresAt: Date,
  passwordResetTokenHash: { type: String, default: '' },
  passwordResetExpiresAt: Date,
  lastLoginAt: Date,
}, { timestamps: true })

const tableSchema = new Schema({
  number: { type: String, required: true, trim: true, maxlength: 30, unique: true },
  seats: { type: Number, required: true, min: 1, max: 50 },
  status: { type: String, enum: ['Available', 'Occupied', 'Cleaning'], default: 'Available' },
}, { timestamps: true })

const settingsSchema = new Schema({
  key: { type: String, default: 'restaurant', unique: true },
  value: { type: Schema.Types.Mixed, default: {} },
}, { timestamps: true, minimize: false })

const reviewSchema = new Schema({
  productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
  idempotencyKey: { type: String, unique: true, sparse: true },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  rating: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, required: true, trim: true, maxlength: 3000 },
  photoUrl: { type: String, default: '', maxlength: 700000 },
}, { timestamps: true })
reviewSchema.index({ productId: 1, createdAt: -1 })

const waiterRequestSchema = new Schema({
  tableNumber: { type: String, required: true, trim: true, maxlength: 30, index: true },
  status: { type: String, enum: ['pending', 'acknowledged', 'completed', 'cancelled'], default: 'pending', index: true },
  message: { type: String, default: 'Customer requested assistance.', maxlength: 300 },
}, { timestamps: true })

export const Category = mongoose.models.Category || mongoose.model('Category', categorySchema)
export const Product = mongoose.models.Product || mongoose.model('Product', productSchema)
export const Order = mongoose.models.Order || mongoose.model('Order', orderSchema)
export const Admin = mongoose.models.Admin || mongoose.model('Admin', adminSchema)
export const Customer = mongoose.models.Customer || mongoose.model('Customer', customerSchema)
export const Table = mongoose.models.Table || mongoose.model('Table', tableSchema)
export const Settings = mongoose.models.Settings || mongoose.model('Settings', settingsSchema)
export const Review = mongoose.models.Review || mongoose.model('Review', reviewSchema)
export const WaiterRequest = mongoose.models.WaiterRequest || mongoose.model('WaiterRequest', waiterRequestSchema)
export const categoryNames = categories
