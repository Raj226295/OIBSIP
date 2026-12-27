import { Component, lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowRight, ArrowUpDown, BadgePercent, CalendarDays, Check, CheckCircle2, ChefHat, CircleHelp, CreditCard,
  ChartNoAxesColumnIncreasing, ChevronDown, ChevronLeft, ChevronRight,
  CircleX, Clock3, Eye, FileText,
  ConciergeBell, Flame, Grid2X2, Headphones, House, Mail, MessageCircle, Minus,
  List, PackageCheck, Pencil, Plus, Search, Send, Shield, ShoppingCart, SlidersHorizontal,
  Leaf, LifeBuoy, LogOut, Menu, Star, Tag, Trash2, Truck, UserRound, Users, Utensils, X,
} from 'lucide-react'
import './App.css'
import BellAnimation from './BellAnimation.jsx'
import DineInPaymentPage from './DineInPaymentPage.jsx'
import DeliveryCheckoutPage from './DeliveryCheckoutPage.jsx'
import DeliveryConfirmationPage from './DeliveryConfirmationPage.jsx'
import DeliveryTrackingPage from './DeliveryTrackingPage.jsx'
import AdminDashboard from './AdminDashboard.jsx'
import MobileBottomNav from './components/MobileBottomNav.jsx'
import CustomerAuthPages from './components/CustomerAuthPages.jsx'
const ProductDetailsModal = lazy(() => import('./components/ProductDetailsModal.jsx'))

class ProductDetailsErrorBoundary extends Component {
  state = { hasError: false }
  static getDerivedStateFromError() { return { hasError: true } }
  render() {
    if (this.state.hasError) return <div className="product-modal-error" role="alert"><section><h2>Product details could not be opened</h2><p>Please close this panel and try again.</p><button type="button" onClick={this.props.onClose}>Close</button></section></div>
    return this.props.children
  }
}

import { migratePizzaProducts, pizzaCategories, pizzaProducts } from './menuData.js'
import { apiRequest, createOrder, customerToken, fetchProducts } from './lib/api.js'

function PizzaSliceIcon({ size = 18 }) {
  return <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M3.2 20.4C9.1 9.1 17.1 4.2 27.6 4.1l1 2.2c.2 7.3-2.2 15.5-7.9 22.6-.7.8-1.8.7-2.3-.2l-2.1-3.5-3.6 1.7a1.5 1.5 0 0 1-2-.7l-1.5-3.4-4 .1c-1.5 0-2.7-1.2-2-2.5Z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/><path d="M6.3 19.1c5.3-8.5 11.7-12.2 20.5-12.6M15.8 12.2a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Zm7.5 3.2a1.45 1.45 0 1 0 0 2.9 1.45 1.45 0 0 0 0-2.9Zm-11 2.4a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 0 0 0-2.5Z" fill="currentColor"/></svg>
}

const readMenuProducts = () => {
  try {
    const saved = JSON.parse(window.localStorage.getItem('tastybites-menu-products') || 'null')
    return migratePizzaProducts(saved).filter((product) => product.active !== false).map((product, index) => ({ ...product, id: product.id ?? index + 1, image: product.image || pizzaProducts[index % pizzaProducts.length].image }))
  } catch { return pizzaProducts.map((product, index) => ({ ...product, id: index + 1 })) }
}
const stableProductId = (id, index) => { if (Number.isFinite(Number(id))) return Number(id); const suffix = String(id || '').match(/(\d+)$/)?.[1]; return suffix ? Number(suffix) : [...String(id || index)].reduce((value, char) => (value * 31 + char.charCodeAt(0)) % 1000000000, 7) }
const dishesSeed = readMenuProducts()
const dishes = dishesSeed.map((dish, index) => ({ ...dish, id: stableProductId(dish.id, index), image: dish.image?.startsWith('http') ? dish.image : dish.image || pizzaProducts[index % pizzaProducts.length].image, oldPrice: dish.oldPrice || null, popular: dish.popular ?? dish.featured, available: dish.available !== false }))
const productDetails = Object.fromEntries(dishes.map((dish) => [dish.id, { detailDescription: dish.detailDescription || dish.description, ingredients: [], allergens: 'Contains wheat and dairy. Ask our team about specific allergens.' }]))
const categories = [{ name: 'All', icon: Grid2X2 }, ...pizzaCategories.map((item) => ({ name: item.name, icon: PizzaSliceIcon }))]
const AUTH_PATHS = { '/login': 'customerLogin', '/admin/login': 'customerLogin', '/signup': 'customerSignup', '/forgot-password': 'customerForgot', '/verify-email': 'customerVerify', '/reset-password': 'customerReset' }
const AUTH_MODES = { customerLogin: 'login', customerSignup: 'signup', customerForgot: 'forgot', customerVerify: 'verify', customerReset: 'reset' }
const AUTH_PATH_BY_PAGE = { customerLogin: '/login', customerSignup: '/signup', customerForgot: '/forgot-password', customerVerify: '/verify-email', customerReset: '/reset-password' }

const helpFaqs = [
  { question: 'How do I place an order?', answer: 'Choose your pizzas, customize them, then review your cart and place your order.' , icon: Utensils, tone: 'orange' },
  { question: 'What payment methods are accepted?', answer: 'Payment options can vary by restaurant. Please confirm the available method with the restaurant team before placing your order.', icon: CreditCard, tone: 'green' },
  { question: 'Is home delivery available?', answer: 'Delivery availability can vary by dish and restaurant. Check the order type options in your cart for this menu.', icon: Truck, tone: 'blue' },
  { question: 'Can I track my order?', answer: 'Open My Orders to review the order status available for your recent orders.', icon: Clock3, tone: 'orange' },
  { question: 'How do I apply an offer?', answer: 'Open Offers, choose an available dish, and add it to your cart at the displayed offer price.', icon: BadgePercent, tone: 'purple' },
  { question: 'What if I receive the wrong item?', answer: 'Use Call Waiter while dining in, or contact the restaurant team using the support options on this page.', icon: CircleX, tone: 'red' },
  { question: 'Can I change my order after placing it?', answer: 'Please contact the restaurant team as soon as possible. Changes depend on the order’s preparation status.', icon: FileText, tone: 'blue' },
  { question: 'How can I request help at my table?', answer: 'Open Call Waiter and send a request from the table QR menu.', icon: ConciergeBell, tone: 'green' },
]

const helpTopics = [
  { title: 'Order Issues', description: 'Missing item, wrong order, refunds etc.', icon: FileText, tone: 'orange', subject: 'Order support' },
  { title: 'Payment Support', description: 'Payment failed, refund status, payment methods', icon: CreditCard, tone: 'blue', subject: 'Payment support' },
  { title: 'Delivery Support', description: 'Track order, delivery delay, address issues', icon: Truck, tone: 'purple', subject: 'Delivery support' },
  { title: 'Technical Support', description: 'App/website issues, login problems, other help', icon: LifeBuoy, tone: 'green', subject: 'Technical support' },
]

const money = (amount) => `₹${amount.toLocaleString('en-IN')}`
const photo = (id, width = 1000) => /^(https?:|data:|blob:|\/)/i.test(String(id || '')) ? id : `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=90`
const loadRazorpay = () => {
  if (window.Razorpay) return Promise.resolve(window.Razorpay)
  return new Promise((resolve, reject) => {
    const existing = document.querySelector('#razorpay-checkout-script')
    const script = existing || document.createElement('script')
    script.id = 'razorpay-checkout-script'
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.onload = () => window.Razorpay ? resolve(window.Razorpay) : reject(new Error('Razorpay Checkout could not be loaded.'))
    script.onerror = () => reject(new Error('Could not load Razorpay Checkout. Check your internet connection and try again.'))
    if (!existing) document.body.appendChild(script)
  })
}

const offerItems = dishes.filter((dish) => dish.popular).map((dish) => ({ dishId: dish.id, name: dish.name, description: dish.description, category: dish.category, cuisine: /paneer|spicy|chicken special|bbq/i.test(dish.category) ? 'Indian' : 'Italian', price: dish.price, originalPrice: Math.round(dish.price * 1.15), rating: dish.rating || 4.6, veg: dish.veg, image: dish.image, availableFor: ['Dine-in', 'Home Delivery'], available: dish.available !== false, popular: true }))
const CUSTOMER_SESSION_KEY = 'tastyBitesPizzaCustomerSessionV2'
const CUSTOMER_PAGES = new Set(['menu', 'orders', 'offers', 'help', 'waiter', 'payment', 'onlinePayment', 'confirmation', 'deliveryCheckout', 'deliveryConfirmation', 'deliveryTracking'])

const readCustomerSession = () => {
  try { return JSON.parse(window.sessionStorage.getItem(CUSTOMER_SESSION_KEY) || '{}') }
  catch { return {} }
}
const getOfferDiscount = ({ price, originalPrice }) => Math.max(0, Math.round(((originalPrice - price) / originalPrice) * 100))

function OfferCard({ offer, quantity, onQuantityChange }) {
  const sourceDish = dishes.find((dish) => dish.id === offer.dishId)
  const isPopular = offer.popular ?? sourceDish?.popular ?? false
  return <article className="offer-card">
    <div className="offer-image-wrap">
      <img className="offer-image" src={photo(offer.image, 1200)} alt={offer.name} loading="lazy" decoding="async" />
      <span className={`offer-diet-mark ${offer.veg ? 'veg' : 'nonveg'}`} role="img" aria-label={offer.veg ? 'Vegetarian' : 'Non-vegetarian'}>{offer.veg ? <span /> : <i />}</span>
      <span className="offer-rating"><Star size={16} fill="currentColor" /> {offer.rating.toFixed(1)}</span>
      {isPopular && <span className="offer-popular"><Flame size={14} fill="currentColor" /> Popular</span>}
      <span className="offer-ribbon-wrap"><i className="offer-ribbon-tail" aria-hidden="true" /><span className="offer-ribbon"><b>{getOfferDiscount(offer)}% <small>OFF</small></b></span></span>
      {!offer.available && <span className="offer-unavailable">Currently unavailable</span>}
    </div>
    <div className="offer-card-copy">
      <h2>{offer.name}</h2>
      <p>{offer.description}</p>
      <div className="offer-card-footer">
        <div className="offer-price"><strong>{money(offer.price)}</strong><del>{money(offer.originalPrice)}</del></div>
        {quantity > 0 ? <div className="quantity-control offer-quantity" aria-label={`${offer.name} quantity`}><button onClick={() => onQuantityChange(-1)} aria-label={`Remove one ${offer.name}`}><Minus size={16} /></button><span>{quantity}</span><button onClick={() => onQuantityChange(1)} aria-label={`Add one ${offer.name}`}><Plus size={16} /></button></div> : <button className="offer-add-button" disabled={!offer.available} onClick={() => onQuantityChange(1)}>{offer.available ? <>Add <Plus size={18} strokeWidth={2.5} /></> : 'Unavailable'}</button>}
      </div>
    </div>
  </article>
}

function OffersFilter({ active, setActive, counts, sortBy, setSortBy, open, setOpen, draft, setDraft, apply, clear }) {
  const filters = [
    { id: 'All Offers', label: 'All Offers', count: counts.all, icon: Tag },
    { id: 'Dine-in', label: 'Dine-in', count: counts.dineIn, icon: Utensils },
    { id: 'Home Delivery', label: 'Home Delivery', count: counts.delivery, icon: Truck },
  ]
  const update = (key, value) => setDraft((current) => ({ ...current, [key]: value }))
  return <>
    <div className="offers-filter-row">
      <div className="offers-filter-group" role="tablist" aria-label="Filter offers by order type">
        {filters.map(({ id, label, count, icon: Icon }) => <button key={id} className={`offers-filter-button ${active === id ? 'selected' : ''}`} onClick={() => setActive(id)} role="tab" aria-selected={active === id}><Icon size={19} /><span>{label} ({count})</span></button>)}
      </div>
      <div className="offers-filter-actions">
        <button className={`offers-filter-toggle ${open ? 'selected' : ''}`} aria-expanded={open} onClick={() => setOpen(!open)}><SlidersHorizontal size={18} /><span>Filters</span><ChevronDown size={15} className={open ? 'turned' : ''} /></button>
        <label className="offers-sort"><SlidersHorizontal size={18} /><span>{sortBy === 'discount' ? 'Sort By' : ({ 'price-low': 'Price Low to High', 'price-high': 'Price High to Low', rating: 'Top Rated' })[sortBy]}</span><select value={sortBy} onChange={(event) => setSortBy(event.target.value)} aria-label="Sort offers"><option value="discount">Highest Discount</option><option value="price-low">Price Low to High</option><option value="price-high">Price High to Low</option><option value="rating">Top Rated</option></select><ChevronDown size={16} /></label>
      </div>
    </div>
    {open && <section className="offers-filter-panel" aria-label="Offer filters">
      <div className="offers-filter-columns">
        <fieldset><legend><Leaf size={17} /> Dietary Preference</legend>{[['all', 'All'], ['veg', 'Vegetarian'], ['nonveg', 'Non-Vegetarian']].map(([value, label]) => <label key={value}><input type="radio" name="offer-diet" checked={draft.diet === value} onChange={() => update('diet', value)} /><span>{label}</span></label>)}</fieldset>
        <fieldset><legend><ChefHat size={17} /> Cuisine</legend>{[['all', 'All'], ['Indian', 'Indian'], ['Italian', 'Italian']].map(([value, label]) => <label key={value}><input type="radio" name="offer-cuisine" checked={draft.cuisine === value} onChange={() => update('cuisine', value)} /><span>{label}</span></label>)}</fieldset>
        <fieldset><legend><span className="offers-rupee">₹</span> Price Range</legend>{[['all', 'All'], ['under100', 'Under ₹100'], ['100-200', '₹100 – ₹200'], ['200-300', '₹200 – ₹300'], ['above300', 'Above ₹300']].map(([value, label]) => <label key={value}><input type="radio" name="offer-price" checked={draft.price === value} onChange={() => update('price', value)} /><span>{label}</span></label>)}</fieldset>
        <fieldset><legend><Star size={17} /> Rating</legend>{[['all', 'All'], ['4.0', '4.0+'], ['4.5', '4.5+'], ['4.8', '4.8+']].map(([value, label]) => <label key={value}><input type="radio" name="offer-rating" checked={draft.rating === value} onChange={() => update('rating', value)} /><span>{label === 'all' ? label : <><Star size={13} fill="currentColor" /> {label}</>}</span></label>)}</fieldset>
      </div>
      <div className="offers-filter-panel-actions"><button className="offers-clear-filters" onClick={clear}><Trash2 size={15} /> Clear All</button><button className="offers-apply-filters" onClick={apply}><Search size={17} /> Apply Filters</button></div>
    </section>}
  </>
}

function MenuFilterPanel({ draft, setDraft, clear, apply, panelRef }) {
  const groups = [
    { key: 'category', title: <><PizzaSliceIcon size={17} /> Pizza Category</>, options: [['all', 'All'], ['Veg Pizza', 'Veg Pizza'], ['Non-Veg Pizza', 'Non-Veg Pizza']] },
    { key: 'availability', title: <><CheckCircle2 size={17} /> Availability</>, options: [['all', 'All'], ['available', 'Available'], ['unavailable', 'Unavailable']] },
    { key: 'price', title: <><span className="offers-rupee">₹</span> Price Range</>, options: [['all', 'All'], ['under100', 'Under ₹100'], ['100-200', '₹100 – ₹200'], ['200-300', '₹200 – ₹300'], ['above300', 'Above ₹300']] },
  ]
  const update = (key, value) => setDraft((current) => ({ ...current, [key]: value }))
  return <section ref={panelRef} className="offers-filter-panel menu-expanded-filter" aria-label="Menu filters">
    <div className="offers-filter-columns">
      {groups.map(({ key, title, options }) => <fieldset key={key}><legend>{title}</legend>{options.map(([value, label]) => <label key={value}><input type="radio" name={`menu-${key}`} checked={draft[key] === value} onChange={() => update(key, value)} /><span>{label}</span></label>)}</fieldset>)}
    </div>
    <div className="offers-filter-panel-actions"><button className="menu-clear-filters" onClick={clear}><Trash2 size={14} /> Clear All</button><button className="menu-apply-filters" onClick={apply}><Search size={17} /> Apply Filters</button></div>
  </section>
}

function StatusBadge({ status }) {
  const Icon = status === 'Preparing' ? Clock3 : status === 'Placed' ? PackageCheck : status === 'Delivered' ? Truck : status === 'Cancelled' ? CircleX : CheckCircle2
  return <span className={`status-badge status-${status.toLowerCase()}`}><Icon size={15} />{status}{status === 'Preparing' && <small>Order sent to kitchen</small>}</span>
}

function ChartIcon() {
  return <ChartNoAxesColumnIncreasing className="summary-trend" size={21} />
}

function ListIcon() {
  return <List size={19} />
}

function App() {
  const [persistedSession] = useState(readCustomerSession)
  const [category, setCategory] = useState(['All', ...pizzaCategories.map((item) => item.name)].includes(persistedSession.category) ? persistedSession.category : 'All')
  const [databaseProducts, setDatabaseProducts] = useState(null)
  const [localDishes, setLocalDishes] = useState(readMenuProducts)
  useEffect(() => {
    let active = true
    const updateMenu = () => { setLocalDishes(readMenuProducts()); fetchProducts().then(({ products: rows }) => { if (active) setDatabaseProducts(rows) }).catch(() => {}) }
    fetchProducts().then(({ products: rows }) => { if (active) setDatabaseProducts(rows) }).catch(() => {})
    window.addEventListener('tastybites-menu-updated', updateMenu)
    window.addEventListener('storage', updateMenu)
    return () => { active = false; window.removeEventListener('tastybites-menu-updated', updateMenu); window.removeEventListener('storage', updateMenu) }
  }, [])
  const liveDishes = useMemo(() => (databaseProducts || localDishes).map((dish, index) => ({ ...dish, id: dish._id && dish.legacyNumericId == null ? dish._id : stableProductId(dish.id, index), dbId: dish._id || null, image: dish.image?.startsWith('http') || dish.image?.startsWith('data:') ? dish.image : dish.image || pizzaProducts[index % pizzaProducts.length].image, popular: dish.popular ?? dish.featured, available: dish.available !== false })), [localDishes, databaseProducts])
  const liveCategories = categories
  const [query, setQuery] = useState(persistedSession.query || '')
  const [menuFiltersOpen, setMenuFiltersOpen] = useState(false)
  const menuFilterButtonRef = useRef(null)
  const menuFilterPanelRef = useRef(null)
  const [menuFilterDraft, setMenuFilterDraft] = useState({ category: 'all', availability: 'all', price: 'all', ...persistedSession.menuFilterDraft })
  const [menuFacetFilters, setMenuFacetFilters] = useState({ availability: 'all', price: 'all', ...persistedSession.menuFacetFilters })
  const [menuSort, setMenuSort] = useState(persistedSession.menuSort || 'recommended')
  useEffect(() => {
    if (!menuFiltersOpen) return undefined
    const closeOutside = (event) => {
      if (menuFilterButtonRef.current?.contains(event.target) || menuFilterPanelRef.current?.contains(event.target)) return
      setMenuFiltersOpen(false)
    }
    const closeEscape = (event) => { if (event.key === 'Escape') setMenuFiltersOpen(false) }
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('keydown', closeEscape)
    return () => { document.removeEventListener('pointerdown', closeOutside); document.removeEventListener('keydown', closeEscape) }
  }, [menuFiltersOpen])
  const [cart, setCart] = useState(persistedSession.cart || {})
  const [selectedProduct, setSelectedProduct] = useState(() => {
    const product = dishes.find((item) => item.id === persistedSession.selectedProductId)
    return product ? { ...product, ...productDetails[product.id] } : null
  })
  const [orderType, setOrderType] = useState(persistedSession.orderType || 'Dine-in')
  const [instructions, setInstructions] = useState(persistedSession.instructions || '')
  const [notice, setNotice] = useState('')
  const [profileOpen, setProfileOpen] = useState(false)
  const [customerProfile, setCustomerProfile] = useState(null)
  const [profileLoading, setProfileLoading] = useState(false)
  const [profileError, setProfileError] = useState('')
  const [profileEditing, setProfileEditing] = useState(false)
  const [profileSaving, setProfileSaving] = useState(false)
  const [profileDraft, setProfileDraft] = useState({ fullName: '', phone: '' })
  const [cartOpen, setCartOpen] = useState(Boolean(persistedSession.cartOpen))
  const cartIconRef = useRef(null)
  const isAdminAuthenticated = () => Boolean(window.localStorage.getItem('tastyAdminToken') || window.sessionStorage.getItem('tastyAdminToken'))
  const [page, setPage] = useState(() => window.location.pathname.startsWith('/admin') && window.location.pathname !== '/admin/login' ? (isAdminAuthenticated() ? 'adminDashboard' : 'customerLogin') : AUTH_PATHS[window.location.pathname] || (CUSTOMER_PAGES.has(persistedSession.page) ? persistedSession.page : 'menu'))
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [orderQuery, setOrderQuery] = useState(persistedSession.orderQuery || '')
  const [orderTypeFilter, setOrderTypeFilter] = useState(persistedSession.orderTypeFilter || 'All')
  const [placedOrders, setPlacedOrders] = useState(persistedSession.placedOrders || [])
  const [statusFilter, setStatusFilter] = useState(persistedSession.statusFilter || 'All Status')
  const [ordersPage, setOrdersPage] = useState(persistedSession.ordersPage || 1)
  const [selectedOrder, setSelectedOrder] = useState(null)
  const [orderStatusOverrides, setOrderStatusOverrides] = useState(persistedSession.orderStatusOverrides || {})
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false)
  const [cancelLoading, setCancelLoading] = useState(false)
  const [cancelError, setCancelError] = useState('')
  const [cancelSuccess, setCancelSuccess] = useState('')
  const cancelRequestLock = useRef(false)
  const cancelIdempotencyKeys = useRef({})
  const cancelDialogRef = useRef(null)
  const cancelTriggerRef = useRef(null)
  const orderDoneRef = useRef(null)
  const [dateRange, setDateRange] = useState(persistedSession.dateRange || 'Last 30 days')
  const [offerFilter, setOfferFilter] = useState(persistedSession.offerFilter || 'All Offers')
  const [offersSearch, setOffersSearch] = useState(persistedSession.offersSearch || '')
  const [offersSort, setOffersSort] = useState(persistedSession.offersSort || 'discount')
  const [offersFiltersOpen, setOffersFiltersOpen] = useState(false)
  const [offerFilterDraft, setOfferFilterDraft] = useState(persistedSession.offerFilterDraft || { diet: 'all', cuisine: 'all', price: 'all', rating: 'all' })
  const [offerFacetFilters, setOfferFacetFilters] = useState(persistedSession.offerFacetFilters || { diet: 'all', cuisine: 'all', price: 'all', rating: 'all' })
  const [cartPriceOverrides, setCartPriceOverrides] = useState(persistedSession.cartPriceOverrides || {})
  const [waiterState, setWaiterState] = useState('idle')
  const [waiterMessage, setWaiterMessage] = useState('')
  const [bellRinging, setBellRinging] = useState(false)
  const waiterTimer = useRef(null)
  const waiterRequestPending = useRef(false)
  const audioContext = useRef(null)
  const [openFaq, setOpenFaq] = useState(-1)
  const [showAllFaqs, setShowAllFaqs] = useState(false)
  const [supportTopic, setSupportTopic] = useState(persistedSession.supportTopic || 'General support')
  const [supportDraft, setSupportDraft] = useState(persistedSession.supportDraft || { name: '', phone: '', email: '', message: '' })
  const [supportFeedback, setSupportFeedback] = useState('')
  const supportFormRef = useRef(null)
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState(persistedSession.selectedPaymentMethod || 'online')
  const [checkoutLoading, setCheckoutLoading] = useState(false)
  const [checkoutError, setCheckoutError] = useState('')
  const [paymentSession, setPaymentSession] = useState(persistedSession.paymentSession || null)
  const [placedOrder, setPlacedOrder] = useState(persistedSession.placedOrder || null)
  const [deliveryPlacedOrder, setDeliveryPlacedOrder] = useState(persistedSession.deliveryPlacedOrder || null)
  const checkoutRequestLock = useRef(false)
  const checkoutRequestKey = useRef(null)
  const qrParams = new URLSearchParams(window.location.search)
  const qrTableId = qrParams.get('table') || qrParams.get('tableNo') || window.sessionStorage.getItem('tableId') || window.sessionStorage.getItem('tableNo') || ''
  const checkoutTableNumber = qrTableId || '5'
  const supportEmail = import.meta.env.VITE_SUPPORT_EMAIL || 'hello@tastybites.example'

  useEffect(() => {
    if (window.location.pathname.startsWith('/admin')) return
    const snapshot = {
      page, category, query, menuFilterDraft, menuFacetFilters, menuSort, cart,
      selectedProductId: selectedProduct?.id || null, orderType, instructions, cartOpen,
      orderQuery, orderTypeFilter, placedOrders, statusFilter, ordersPage, orderStatusOverrides,
      dateRange, offerFilter, offersSearch, offersSort, offerFilterDraft, offerFacetFilters,
      cartPriceOverrides, supportTopic, supportDraft, selectedPaymentMethod, paymentSession,
      placedOrder, deliveryPlacedOrder,
    }
    try { window.sessionStorage.setItem(CUSTOMER_SESSION_KEY, JSON.stringify(snapshot)) } catch { /* Continue without persistence if storage is unavailable. */ }
  }, [page, category, query, menuFilterDraft, menuFacetFilters, menuSort, cart, selectedProduct, orderType, instructions, cartOpen, orderQuery, orderTypeFilter, placedOrders, statusFilter, ordersPage, orderStatusOverrides, dateRange, offerFilter, offersSearch, offersSort, offerFilterDraft, offerFacetFilters, cartPriceOverrides, supportTopic, supportDraft, selectedPaymentMethod, paymentSession, placedOrder, deliveryPlacedOrder])

  useEffect(() => {
    const savedScroll = Number(window.sessionStorage.getItem(`tastyBitesScroll:${page}`) || 0)
    const frame = requestAnimationFrame(() => window.scrollTo({ top: savedScroll, behavior: 'auto' }))
    let pendingFrame = 0
    const rememberScroll = () => {
      cancelAnimationFrame(pendingFrame)
      pendingFrame = requestAnimationFrame(() => window.sessionStorage.setItem(`tastyBitesScroll:${page}`, String(window.scrollY)))
    }
    window.addEventListener('scroll', rememberScroll, { passive: true })
    return () => { cancelAnimationFrame(frame); cancelAnimationFrame(pendingFrame); window.removeEventListener('scroll', rememberScroll) }
  }, [page])

  useEffect(() => {
    const syncAdminRoute = () => {
      if (window.location.pathname.startsWith('/admin') && window.location.pathname !== '/admin/login') setPage(isAdminAuthenticated() ? 'adminDashboard' : 'customerLogin')
      else setPage(AUTH_PATHS[window.location.pathname] || 'menu')
    }
    window.addEventListener('popstate', syncAdminRoute)
    return () => window.removeEventListener('popstate', syncAdminRoute)
  }, [])

  useEffect(() => {
    if (page !== 'orders' || !customerToken()) return undefined
    const controller = new AbortController()
    fetch('/api/customer/orders', { headers: { Accept: 'application/json', Authorization: `Bearer ${customerToken()}` }, signal: controller.signal })
      .then(async (response) => { const body = await response.json().catch(() => ({})); if (!response.ok) throw new Error(body.message || 'Could not load your order history.'); return body.orders || [] })
      .then((rows) => {
        const statusName = (status) => ({ placed: 'Placed', pending_payment: 'Placed', accepted: 'Preparing', preparing: 'Preparing', ready_to_serve: 'Preparing', out_for_delivery: 'Out for Delivery', delivered: 'Delivered', completed: 'Completed', cancelled: 'Cancelled' })[status] || 'Placed'
        const loaded = rows.map((order) => {
          const date = new Date(order.createdAt)
          const address = order.deliveryAddress || {}
          return { id: order.orderId, type: order.orderType === 'dine_in' ? 'Dine-in' : 'Home Delivery', place: order.orderType === 'dine_in' ? `Table ${order.tableNumber || '—'}` : [address.house, address.street, address.city, address.pincode].filter(Boolean).join(', '), items: (order.items || []).flatMap((item) => Array.from({ length: Number(item.quantity || 1) }, () => item.id)), extra: 0, amount: Number(order.total || 0), date: date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }), time: date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }), status: statusName(order.orderStatus) }
        })
        setPlacedOrders((current) => [...loaded, ...current.filter((item) => !loaded.some((row) => row.id === item.id))])
      })
      .catch((error) => { if (error.name !== 'AbortError') setNotice(error.message) })
    return () => controller.abort()
  }, [page])

  const openLogin = () => {
    if (window.location.pathname !== '/login') window.history.pushState({}, '', '/login')
    setPage('customerLogin')
    setMobileMenuOpen(false)
    setCartOpen(false)
  }

  const openCustomerProfile = async () => {
    setMobileMenuOpen(false)
    setProfileOpen(true)
    setProfileLoading(true)
    setProfileError('')
    try {
      const response = await apiRequest('/auth/customer/me')
      setCustomerProfile(response.user)
      setProfileDraft({ fullName: response.user.fullName || '', phone: response.user.phone || '' })
    } catch (error) {
      setProfileError(error.message || 'Could not load your profile.')
    } finally {
      setProfileLoading(false)
    }
  }

  const saveCustomerProfile = async (event) => {
    event.preventDefault()
    setProfileSaving(true)
    setProfileError('')
    try {
      const response = await apiRequest('/auth/customer/me', { method: 'PATCH', body: JSON.stringify(profileDraft) })
      setCustomerProfile(response.user)
      setProfileDraft({ fullName: response.user.fullName || '', phone: response.user.phone || '' })
      setProfileEditing(false)
    } catch (error) {
      setProfileError(error.message || 'Could not save your profile.')
    } finally {
      setProfileSaving(false)
    }
  }

  const logoutCustomer = () => {
    window.localStorage.removeItem('tastyCustomerToken')
    window.sessionStorage.removeItem('tastyCustomerToken')
    setProfileOpen(false)
    setCustomerProfile(null)
    setPlacedOrders([])
    if (window.location.pathname !== '/') window.history.pushState({}, '', '/')
    setPage('menu')
    setNotice('You have been logged out.')
  }

  useEffect(() => {
    if (!profileOpen) return undefined
    const closeOnEscape = (event) => { if (event.key === 'Escape') setProfileOpen(false) }
    document.addEventListener('keydown', closeOnEscape)
    return () => document.removeEventListener('keydown', closeOnEscape)
  }, [profileOpen])

  const enterAdminDashboard = (remember, result) => {
    const storage = remember ? window.localStorage : window.sessionStorage
    window.localStorage.removeItem('tastyCustomerToken')
    window.sessionStorage.removeItem('tastyCustomerToken')
    window.localStorage.removeItem('tastyAdminToken')
    window.sessionStorage.removeItem('tastyAdminToken')
    storage.setItem('tastyAdminToken', result.token)
    if (window.location.pathname !== '/admin/dashboard') window.history.pushState({}, '', '/admin/dashboard')
    setPage('adminDashboard')
  }

  const logoutAdmin = () => {
    window.localStorage.removeItem('tastyAdminToken')
    window.sessionStorage.removeItem('tastyAdminToken')
    window.history.replaceState({}, '', '/login')
    setPage('customerLogin')
  }

  const returnToMenu = () => {
    if (window.location.pathname.startsWith('/admin') || AUTH_PATHS[window.location.pathname]) window.history.pushState({}, '', '/')
    setPage('menu')
    setMobileMenuOpen(false)
  }

  const navigateToCustomerPage = (nextPage) => {
    if (window.location.pathname.startsWith('/admin') || AUTH_PATHS[window.location.pathname]) window.history.pushState({}, '', '/')
    setPage(nextPage)
    setCartOpen(false)
    setMobileMenuOpen(false)
  }

  const navigateAuth = (nextPage, emailValue) => {
    const path = AUTH_PATH_BY_PAGE[nextPage]
    if (!path) return
    const queryString = nextPage === 'customerVerify' && emailValue ? `?email=${encodeURIComponent(emailValue)}` : ''
    window.history.pushState({}, '', `${path}${queryString}`)
    setPage(nextPage); setSelectedProduct(null); setMobileMenuOpen(false); setCartOpen(false)
  }

  const enterCustomerMenu = (result, remember) => {
    if (result.role === 'admin') { enterAdminDashboard(remember, result); return }
    window.localStorage.removeItem('tastyAdminToken')
    window.sessionStorage.removeItem('tastyAdminToken')
    window.localStorage.removeItem('tastyCustomerToken')
    window.sessionStorage.removeItem('tastyCustomerToken')
    ;(remember ? window.localStorage : window.sessionStorage).setItem('tastyCustomerToken', result.token)
    navigateToCustomerPage('menu')
    if (result.created) setNotice(result.emailSent ? 'Account created. Verification email sent; you are signed in.' : 'Account created and signed in. Verification email needs SMTP setup.')
  }

  const submitSupportMessage = (event) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const subject = encodeURIComponent(`Tasty Bites Pizza — ${supportTopic}`)
    const body = encodeURIComponent(`Name: ${form.get('name')}\nMobile: ${form.get('phone')}\nEmail: ${form.get('email') || 'Not provided'}\n\n${form.get('message')}`)
    setSupportFeedback('Opening your email app with this message. It will only be sent after you confirm there.')
    window.location.href = `mailto:${supportEmail}?subject=${subject}&body=${body}`
  }

  const selectSupportTopic = (topic) => {
    setSupportTopic(topic)
    supportFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  useEffect(() => () => {
    window.clearTimeout(waiterTimer.current)
    if (audioContext.current && audioContext.current.state !== 'closed') audioContext.current.close()
  }, [])

  const playBellSound = () => {
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext
      if (!AudioContextClass) return
      if (audioContext.current && audioContext.current.state !== 'closed') audioContext.current.close()
      const context = new AudioContextClass()
      audioContext.current = context
      const now = context.currentTime
      ;[0, 0.18].forEach((offset) => {
        const oscillator = context.createOscillator()
        const gain = context.createGain()
        oscillator.type = 'sine'
        oscillator.frequency.setValueAtTime(880, now + offset)
        oscillator.frequency.exponentialRampToValueAtTime(620, now + offset + 0.35)
        gain.gain.setValueAtTime(0.0001, now + offset)
        gain.gain.exponentialRampToValueAtTime(0.12, now + offset + 0.015)
        gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.45)
        oscillator.connect(gain)
        gain.connect(context.destination)
        oscillator.start(now + offset)
        oscillator.stop(now + offset + 0.46)
      })
      window.setTimeout(() => { if (context.state !== 'closed') context.close() }, 900)
    } catch { /* Sound is optional; the waiter request remains usable. */ }
  }

  const callWaiter = async () => {
    if (waiterRequestPending.current) return
    setBellRinging(true)
    playBellSound()
    window.clearTimeout(waiterTimer.current)
    waiterTimer.current = window.setTimeout(() => setBellRinging(false), 3000)
    setWaiterMessage('')
    const endpoint = import.meta.env.VITE_WAITER_REQUEST_ENDPOINT || '/api/waiter-requests'
    if (!qrTableId) {
      setWaiterState('error')
      setWaiterMessage('Table details are missing. Please reopen this menu using your table QR code.')
      return
    }
    waiterRequestPending.current = true
    setWaiterState('loading')
    try {
      const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tableId: qrTableId }) })
      if (!response.ok) throw new Error('The waiter request could not be sent. Please try again.')
      setWaiterState('success')
      setWaiterMessage('Our staff will be with you shortly.')
    } catch (error) {
      setWaiterState('error')
      setWaiterMessage(error instanceof Error ? error.message : 'The waiter request could not be sent. Please try again.')
    } finally {
      waiterRequestPending.current = false
    }
  }

  const visibleDishes = useMemo(() => {
    const filtered = liveDishes.filter((dish) => {
      const matchesCategory = category === 'All' || dish.category === category
      const matchesSearch = `${dish.name} ${dish.description} ${dish.category}`.toLowerCase().includes(query.trim().toLowerCase())
      const matchesPrice = menuFacetFilters.price === 'all' || (menuFacetFilters.price === 'under100' ? dish.price < 100 : menuFacetFilters.price === '100-200' ? dish.price >= 100 && dish.price <= 200 : menuFacetFilters.price === '200-300' ? dish.price > 200 && dish.price <= 300 : dish.price > 300)
      const matchesAvailability = menuFacetFilters.availability === 'all' || (menuFacetFilters.availability === 'available' ? dish.available : !dish.available)
      return matchesCategory && matchesSearch && matchesPrice && matchesAvailability
    })
    if (menuSort === 'price-low') return filtered.sort((first, second) => first.price - second.price)
    if (menuSort === 'price-high') return filtered.sort((first, second) => second.price - first.price)
    if (menuSort === 'name') return filtered.sort((first, second) => first.name.localeCompare(second.name))
    if (menuSort === 'popular') return filtered.sort((first, second) => Number(second.popular) - Number(first.popular))
    return filtered
  }, [category, query, menuFacetFilters, menuSort, liveDishes])

  const cartEntries = liveDishes.filter((dish) => cart[dish.id] > 0).map((dish) => ({ ...dish, ...cartPriceOverrides[dish.id] }))
  const itemCount = cartEntries.reduce((total, dish) => total + cart[dish.id], 0)
  const subtotal = cartEntries.reduce((total, dish) => total + dish.price * cart[dish.id], 0)
  const tax = Math.round(subtotal * 0.05)
  const deliveryFee = 30
  const deliveryTotal = subtotal + tax + deliveryFee
  const setQuantity = (id, delta, offer = null) => {
    const nextQuantity = Math.max(0, (cart[id] || 0) + delta)
    setCart((current) => ({ ...current, [id]: Math.max(0, (current[id] || 0) + delta) }))
    if (offer) setCartPriceOverrides((current) => ({ ...current, [id]: { name: offer.name, price: offer.price, description: offer.description, offerOriginalPrice: offer.originalPrice } }))
    else if (!nextQuantity) setCartPriceOverrides((current) => { const next = { ...current }; delete next[id]; return next })
  }
  const addProductFromDetails = (product, quantity, customization = {}) => {
    setCart((current) => ({ ...current, [product.id]: (current[product.id] || 0) + quantity }))
    setCartPriceOverrides((current) => ({ ...current, [product.id]: { price: customization.price ?? product.price, customization } }))
  }
  const clearCart = () => { setCart({}); setCartPriceOverrides({}) }

  const offerCounts = {
    all: offerItems.filter((offer) => offer.available).length,
    dineIn: offerItems.filter((offer) => offer.available && offer.availableFor.includes('Dine-in')).length,
    delivery: offerItems.filter((offer) => offer.available && offer.availableFor.includes('Home Delivery')).length,
  }
  const visibleOffers = useMemo(() => {
    const searchTerm = offersSearch.trim().toLowerCase()
    const filtered = offerItems.filter((offer) => {
      const matchesType = offerFilter === 'All Offers' || offer.availableFor.includes(offerFilter)
      const matchesSearch = `${offer.name} ${offer.description} ${offer.category}`.toLowerCase().includes(searchTerm)
      const matchesDiet = offerFacetFilters.diet === 'all' || (offerFacetFilters.diet === 'veg' ? offer.veg : !offer.veg)
      const matchesCuisine = offerFacetFilters.cuisine === 'all' || offer.cuisine === offerFacetFilters.cuisine
      const matchesPrice = offerFacetFilters.price === 'all' || (offerFacetFilters.price === 'under100' ? offer.price < 100 : offerFacetFilters.price === '100-200' ? offer.price >= 100 && offer.price < 200 : offerFacetFilters.price === '200-300' ? offer.price >= 200 && offer.price <= 300 : offer.price > 300)
      const matchesRating = offerFacetFilters.rating === 'all' || offer.rating >= Number(offerFacetFilters.rating)
      return offer.available && matchesType && matchesSearch && matchesDiet && matchesCuisine && matchesPrice && matchesRating
    })
    return filtered.sort((first, second) => {
      if (offersSort === 'price-low') return first.price - second.price
      if (offersSort === 'price-high') return second.price - first.price
      if (offersSort === 'rating') return second.rating - first.rating
      return getOfferDiscount(second) - getOfferDiscount(first)
    })
  }, [offerFilter, offersSearch, offersSort, offerFacetFilters])

  const allOrders = placedOrders.map((order) => ({ ...order, status: orderStatusOverrides[order.id] || order.status }))
  const filteredOrders = useMemo(() => allOrders.filter((order) => {
    const matchesQuery = `${order.id} ${order.place} ${order.items.map((id) => liveDishes.find((dish) => dish.id === id)?.name).join(' ')}`.toLowerCase().includes(orderQuery.toLowerCase())
    const matchesType = orderTypeFilter === 'All' || (orderTypeFilter === 'Delivery' ? order.type === 'Home Delivery' : order.type === orderTypeFilter)
    const matchesStatus = statusFilter === 'All Status' || order.status === statusFilter
    const matchesDate = dateRange !== 'Last 7 days' || new Date(order.date).getTime() >= new Date('23 Oct 2026').getTime()
    return matchesQuery && matchesType && matchesStatus && matchesDate
  }), [placedOrders, orderStatusOverrides, orderQuery, orderTypeFilter, statusFilter, dateRange, liveDishes])
  const pageOrders = filteredOrders.slice((ordersPage - 1) * 10, ordersPage * 10)
  const orderCounts = {
    total: allOrders.length,
    completed: allOrders.filter((order) => order.status === 'Completed').length,
    delivered: allOrders.filter((order) => order.status === 'Delivered').length,
    cancelled: allOrders.filter((order) => order.status === 'Cancelled').length,
    dineIn: allOrders.filter((order) => order.type === 'Dine-in').length,
    delivery: allOrders.filter((order) => order.type === 'Home Delivery').length,
  }

  useEffect(() => {
    if (!cancelConfirmOpen) return undefined
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !cancelRequestLock.current) {
        event.preventDefault()
        event.stopPropagation()
        setCancelConfirmOpen(false)
        setCancelError('')
        return
      }
      if (event.key !== 'Tab' || !cancelDialogRef.current) return
      const focusable = [...cancelDialogRef.current.querySelectorAll('button:not([disabled])')]
      if (!focusable.length) return
      if (event.shiftKey && document.activeElement === focusable[0]) { event.preventDefault(); focusable.at(-1).focus() }
      else if (!event.shiftKey && document.activeElement === focusable.at(-1)) { event.preventDefault(); focusable[0].focus() }
    }
    document.addEventListener('keydown', onKeyDown, true)
    requestAnimationFrame(() => cancelDialogRef.current?.querySelector('.keep-order-button')?.focus())
    return () => {
      document.removeEventListener('keydown', onKeyDown, true)
      requestAnimationFrame(() => (cancelTriggerRef.current || orderDoneRef.current)?.focus({ preventScroll: true }))
    }
  }, [cancelConfirmOpen])

  const requestOrderCancellation = async () => {
    if (cancelRequestLock.current || !selectedOrder) return
    if (String(selectedOrder.status).toLowerCase() !== 'preparing') {
      setCancelConfirmOpen(false)
      setCancelError('This order can no longer be cancelled because its status has changed.')
      return
    }
    const endpointTemplate = import.meta.env.VITE_ORDER_CANCEL_ENDPOINT?.trim() || '/api/orders/:orderId/cancel'
    cancelRequestLock.current = true
    setCancelLoading(true)
    setCancelError('')
    try {
      const orderId = String(selectedOrder.id)
      const endpoint = endpointTemplate.includes(':orderId')
        ? endpointTemplate.replace(':orderId', encodeURIComponent(orderId))
        : `${endpointTemplate.replace(/\/$/, '')}/${encodeURIComponent(orderId)}/cancel`
      cancelIdempotencyKeys.current[orderId] ||= window.crypto?.randomUUID?.() || `cancel-${orderId}-${Date.now()}`
      const response = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'Idempotency-Key': cancelIdempotencyKeys.current[orderId], 'X-Order-Token': selectedOrder.cancellationToken || '', ...(customerToken() ? { Authorization: `Bearer ${customerToken()}` } : {}) },
        body: JSON.stringify({ reason: 'Customer requested cancellation' }),
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) {
        if (response.status === 409) throw new Error(result.message || 'This order is no longer being prepared and cannot be cancelled.')
        if (response.status === 401 || response.status === 403) throw new Error(result.message || 'We could not verify your order session. Please contact the restaurant for help.')
        throw new Error(result.message || 'We could not cancel this order. Please try again.')
      }
      const updatedStatus = String(result.order?.orderStatus || result.order?.status || result.orderStatus || result.status || '').toLowerCase()
      if (updatedStatus !== 'cancelled') throw new Error('The server did not confirm that this order was cancelled. Please refresh the order status.')
      const cancelledOrder = { ...selectedOrder, status: 'Cancelled' }
      setSelectedOrder(cancelledOrder)
      setPlacedOrders((current) => current.map((order) => order.id === orderId ? cancelledOrder : order))
      setOrderStatusOverrides((current) => ({ ...current, [orderId]: 'Cancelled' }))
      setCancelConfirmOpen(false)
      setCancelSuccess('Your order has been cancelled successfully.')
    } catch (error) {
      setCancelError(error instanceof Error ? error.message : 'We could not cancel this order. Please try again.')
    } finally {
      cancelRequestLock.current = false
      setCancelLoading(false)
    }
  }

  const placeOrder = () => {
    if (!itemCount) {
      setNotice('Add a dish to your cart to get started.')
      return
    }
    if (orderType === 'Dine-in') {
      checkoutRequestKey.current = null
      setCheckoutError('')
      setSelectedPaymentMethod('online')
      setPage('payment')
      setCartOpen(false)
      return
    }
    setCheckoutError('')
    checkoutRequestKey.current = null
    setPage('deliveryCheckout')
    setCartOpen(false)
  }

  const submitDeliveryOrder = async (event) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setCheckoutError('')
    const address = { fullName: form.get('fullName'), phone: form.get('phone'), house: form.get('house'), street: form.get('street'), city: form.get('city'), pincode: form.get('pincode') }
    const placedAt = new Date().toISOString()
    const snapshot = checkoutSnapshot()
    let order
    try {
      order = await createOrder({ orderType: 'delivery', items: snapshot, paymentMethod: 'payment_later', deliveryAddress: address, deliveryNotes: form.get('deliveryNotes'), specialInstructions: instructions }, getCheckoutKey())
    } catch (error) { setCheckoutError(error instanceof Error ? error.message : 'We could not place your delivery order. Please try again.'); return }
    const orderId = String(order.orderId)
    const date = new Date(placedAt)
    setDeliveryPlacedOrder({ ...order, itemCount, placedAt: order.createdAt || placedAt })
    const historyOrder = { id: orderId, type: 'Home Delivery', place: `${address.house}, ${address.street}, ${address.city} ${address.pincode}`, items: snapshot.flatMap((item) => Array.from({ length: item.quantity }, () => item.id)), extra: 0, amount: Number(order.total), date: date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }), time: date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }), status: 'Placed' }
    setPlacedOrders((current) => [historyOrder, ...current.filter((existing) => existing.id !== historyOrder.id)])
    clearCart()
    setInstructions('')
    setPage('deliveryConfirmation')
  }

  const checkoutSnapshot = () => cartEntries.map((item) => ({ id: item.dbId || item.id, name: item.name, quantity: cart[item.id], price: item.price, image: item.image, customization: cartPriceOverrides[item.id]?.customization || null }))
  const recordPlacedOrder = (order) => {
    const placedAt = order.placedAt || new Date().toISOString()
    const date = new Date(placedAt)
    const apiStatus = String(order.orderStatus || 'placed').toLowerCase()
    const status = apiStatus === 'preparing' ? 'Preparing' : apiStatus === 'ready to serve' || apiStatus === 'ready_to_serve' ? 'Preparing' : apiStatus === 'completed' || apiStatus === 'served' ? 'Completed' : 'Placed'
    const historyOrder = {
      id: String(order.orderId), type: 'Dine-in', place: `Table ${order.tableNumber}`,
      items: order.items.flatMap((item) => Array.from({ length: item.quantity }, () => item.id)), extra: 0,
      amount: order.total, date: date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
      time: date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }), status, cancellationToken: order.cancellationToken,
    }
    setPlacedOrders((current) => [historyOrder, ...current.filter((existing) => existing.id !== historyOrder.id)])
  }
  const getCheckoutKey = () => {
    if (!checkoutRequestKey.current) checkoutRequestKey.current = window.crypto?.randomUUID?.() || `tb-${Date.now()}`
    return checkoutRequestKey.current
  }
  const orderRequestBody = (method) => ({
    orderType: 'dine_in', tableNumber: checkoutTableNumber,
    items: checkoutSnapshot(), subtotal, tax, total: subtotal + tax,
    specialInstructions: instructions,
    paymentMethod: method,
    paymentStatus: method === 'pay_at_counter' ? 'pending' : 'pending',
    orderStatus: method === 'pay_at_counter' ? 'placed' : 'pending_payment',
  })

  const submitCounterOrder = async () => {
    if (checkoutRequestLock.current) return
    if (!cartEntries.length) { setCheckoutError('Your cart is empty. Add an item before continuing.'); return }
    const endpoint = import.meta.env.VITE_ORDER_CREATE_ENDPOINT || '/api/orders'
    checkoutRequestLock.current = true
    setCheckoutLoading(true)
    setCheckoutError('')
    try {
      const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': getCheckoutKey(), ...(customerToken() ? { Authorization: `Bearer ${customerToken()}`} : {}) }, body: JSON.stringify(orderRequestBody('pay_at_counter')) })
      const data = await response.json().catch(() => null)
      if (!response.ok) throw new Error(data?.message || 'We could not place your order. Please try again.')
      if (!data?.orderId) throw new Error('The server did not return an order ID, so the order was not confirmed.')
      const order = { ...data, orderId: data.orderId, tableNumber: checkoutTableNumber, items: checkoutSnapshot(), itemCount, subtotal, tax, total: subtotal + tax, paymentMethod: 'pay_at_counter', paymentStatus: 'pending', orderStatus: data.orderStatus || 'placed', placedAt: data.placedAt || data.createdAt || new Date().toISOString() }
      setPlacedOrder(order)
      recordPlacedOrder(order)
      clearCart()
      setInstructions('')
      setPage('confirmation')
    } catch (error) {
      setCheckoutError(error instanceof Error ? error.message : 'We could not place your order. Please try again.')
    } finally {
      checkoutRequestLock.current = false
      setCheckoutLoading(false)
    }
  }

  const createOnlinePayment = async () => {
    if (checkoutRequestLock.current) return
    if (!cartEntries.length) { setCheckoutError('Your cart is empty. Add an item before continuing.'); return }
    const endpoint = import.meta.env.VITE_PAYMENT_CREATE_ENDPOINT || '/api/orders'
    checkoutRequestLock.current = true
    setCheckoutLoading(true)
    setCheckoutError('')
    try {
      const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': getCheckoutKey(), ...(customerToken() ? { Authorization: `Bearer ${customerToken()}`} : {}) }, body: JSON.stringify(orderRequestBody('upi')) })
      const data = await response.json().catch(() => null)
      if (!response.ok) throw new Error(data?.message || 'We could not start your payment. Please try again.')
      if (!data?.orderId || (!data.qrCodeUrl && !data.paymentUrl && !(data.provider === 'razorpay' && data.razorpayOrderId && data.keyId))) throw new Error('The payment provider did not return a valid payment session.')
      if (data.amount != null && Number(data.amount) !== subtotal + tax) throw new Error('The payment amount returned by the provider does not match your order total.')
      setPaymentSession(data)
      setPage('onlinePayment')
    } catch (error) {
      setCheckoutError(error instanceof Error ? error.message : 'We could not start your payment. Please try again.')
    } finally {
      checkoutRequestLock.current = false
      setCheckoutLoading(false)
    }
  }

  const verifyOnlinePayment = async () => {
    if (checkoutRequestLock.current) return
    const endpoint = import.meta.env.VITE_PAYMENT_VERIFY_ENDPOINT || '/api/payments/verify'
    checkoutRequestLock.current = true
    setCheckoutLoading(true)
    setCheckoutError('')
    try {
      let verificationDetails = { orderId: paymentSession?.orderId, paymentReference: paymentSession?.paymentReference, tableNumber: checkoutTableNumber }
      if (paymentSession?.provider === 'razorpay') {
        const Razorpay = await loadRazorpay()
        const checkoutResult = await new Promise((resolve, reject) => {
          const checkout = new Razorpay({ key: paymentSession.keyId, amount: paymentSession.razorpayAmount, currency: paymentSession.currency || 'INR', name: 'Tasty Bites Pizza', description: `Order ${paymentSession.orderId}`, order_id: paymentSession.razorpayOrderId, handler: resolve, modal: { ondismiss: () => reject(new Error('Payment window closed. Your order is still pending payment.')) }, theme: { color: '#ff6900' } })
          checkout.on('payment.failed', (event) => reject(new Error(event.error?.description || 'Razorpay payment failed. Please try again.')))
          checkout.open()
        })
        verificationDetails = { orderId: paymentSession.orderId, razorpayPaymentId: checkoutResult.razorpay_payment_id, razorpayOrderId: checkoutResult.razorpay_order_id, razorpaySignature: checkoutResult.razorpay_signature, tableNumber: checkoutTableNumber }
      }
      const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': getCheckoutKey(), ...(customerToken() ? { Authorization: `Bearer ${customerToken()}`} : {}) }, body: JSON.stringify(verificationDetails) })
      const data = await response.json().catch(() => null)
      if (!response.ok) throw new Error(data?.message || 'Payment is not confirmed yet. Complete payment and try again.')
      if (data?.verified !== true || String(data.paymentStatus).toLowerCase() !== 'paid') throw new Error('Payment is not confirmed yet. Complete payment and try again.')
      if (data.amount != null && Number(data.amount) !== subtotal + tax) throw new Error('The verified payment amount does not match your order total. Please contact the restaurant.')
      const order = { ...data, orderId: paymentSession.orderId, tableNumber: checkoutTableNumber, items: checkoutSnapshot(), itemCount, subtotal, tax, total: subtotal + tax, paymentMethod: 'upi', paymentStatus: 'paid', orderStatus: data.orderStatus || 'placed', placedAt: data.placedAt || data.createdAt || new Date().toISOString() }
      setPlacedOrder(order)
      recordPlacedOrder(order)
      clearCart()
      setInstructions('')
      setPage('confirmation')
    } catch (error) {
      setCheckoutError(error instanceof Error ? error.message : 'Payment is not confirmed yet. Complete payment and try again.')
    } finally {
      checkoutRequestLock.current = false
      setCheckoutLoading(false)
    }
  }

  const backToCart = () => {
    if (checkoutLoading) return
    setCheckoutError('')
    setPaymentSession(null)
    checkoutRequestKey.current = null
    setPage('menu')
    setCartOpen(true)
  }

  const mobileBottomNavVisible = ['menu', 'orders', 'offers'].includes(page)
  const mobileBottomNavActiveTab = cartOpen ? 'cart' : page
  const handleMobileBottomNavigation = (destination) => {
    setSelectedProduct(null)
    if (destination === 'cart') {
      setPage('menu')
      setCartOpen(true)
      setMobileMenuOpen(false)
      return
    }
    if (destination === 'orders') setOrdersPage(1)
    navigateToCustomerPage(destination)
  }

  return (
    page === 'adminDashboard' ? <AdminDashboard onLogout={logoutAdmin} /> : <div className={`app-shell ${page === 'orders' ? 'orders-mode' : ''} ${page === 'offers' ? 'offers-mode' : ''} ${page === 'waiter' ? 'waiter-mode' : ''} ${page === 'help' ? 'help-mode' : ''} ${page === 'adminLogin' ? 'admin-login-mode' : ''} ${AUTH_MODES[page] ? 'auth-page-mode' : ''} ${mobileBottomNavVisible ? 'mobile-bottom-nav-visible' : ''} ${['payment', 'onlinePayment', 'confirmation', 'deliveryCheckout', 'deliveryConfirmation', 'deliveryTracking', ...Object.keys(AUTH_MODES)].includes(page) ? 'checkout-mode' : ''}`}>
      <aside className="sidebar">
        <a className="brand" href="#menu" aria-label="Tasty Bites home">
          <span className="brand-mark"><ChefHat size={27} strokeWidth={2.1} /></span>
          <span className="brand-type"><strong>Tasty <i>Bites Pizza</i></strong><small>PIZZA KITCHEN</small></span>
        </a>
        <nav className="side-nav" aria-label="Main navigation">
          <button className={`side-link ${page === 'menu' || ['payment', 'onlinePayment', 'confirmation', 'deliveryCheckout', 'deliveryConfirmation'].includes(page) ? 'active' : ''}`} onClick={() => navigateToCustomerPage('menu')}><Grid2X2 size={19} /><span>Menu</span></button>
          <button className={`side-link ${page === 'orders' ? 'active' : ''}`} onClick={() => { setOrdersPage(1); navigateToCustomerPage('orders') }}><Clock3 size={19} /><span>My Orders</span></button>
          <button className={`side-link ${page === 'offers' ? 'active' : ''}`} onClick={() => navigateToCustomerPage('offers')}><BadgePercent size={19} /><span>Offers</span><span className="nav-new">{offerCounts.all}</span></button>
          <button className={`side-link ${page === 'waiter' ? 'active' : ''}`} onClick={() => navigateToCustomerPage('waiter')}><ConciergeBell size={19} /><span>Call Waiter</span></button>
          <button className={`side-link ${page === 'help' ? 'active' : ''}`} onClick={() => navigateToCustomerPage('help')}><Headphones size={19} /><span>Help &amp; Support</span></button>
        </nav>
        <section className="table-card" id="table" aria-label="Table information">
          <div className="table-top"><span><Users size={18} /> Table No. 5</span><button className="icon-button subtle" aria-label="Edit table"><Pencil size={16} /></button></div>
          <p><Clock3 size={17} /> 10:00 AM – 11:00 PM</p>
          <p className="open-status"><span /> Open Now</p>
        </section>
        {customerToken() ? <button type="button" className="admin-login-link profile-trigger" onClick={openCustomerProfile}><UserRound size={18} strokeWidth={2.1} /><span>Profile</span><ArrowRight size={15} className="admin-login-arrow" /></button> : <button type="button" className="admin-login-link" onClick={openLogin}><Shield size={18} strokeWidth={2.1} /><span>Login</span><ArrowRight size={15} className="admin-login-arrow" /></button>}
      </aside>

      {mobileMenuOpen && <div className="mobile-nav-backdrop" onClick={() => setMobileMenuOpen(false)}>
        <nav className="mobile-drawer" aria-label="Mobile navigation" onClick={(event) => event.stopPropagation()}>
          <div className="mobile-drawer-heading"><span className="brand-mark"><ChefHat size={22} /></span><strong>Tasty <i>Bites Pizza</i></strong><button type="button" className="icon-button" aria-label="Close navigation" onClick={() => setMobileMenuOpen(false)}><X size={19} /></button></div>
          <button type="button" className="mobile-drawer-link" onClick={() => navigateToCustomerPage('menu')}><Grid2X2 size={18} />Menu</button>
          <button type="button" className="mobile-drawer-link" onClick={() => { setOrdersPage(1); navigateToCustomerPage('orders') }}><Clock3 size={18} />My Orders</button>
          <button type="button" className="mobile-drawer-link" onClick={() => navigateToCustomerPage('offers')}><BadgePercent size={18} />Offers</button>
          <button type="button" className="mobile-drawer-link" onClick={() => navigateToCustomerPage('waiter')}><ConciergeBell size={18} />Call Waiter</button>
          <button type="button" className="mobile-drawer-link" onClick={() => navigateToCustomerPage('help')}><Headphones size={18} />Help &amp; Support</button>
          {customerToken() ? <button type="button" className="mobile-drawer-admin" onClick={openCustomerProfile}><UserRound size={18} />Profile<ArrowRight size={15} className="admin-login-arrow" /></button> : <button type="button" className="mobile-drawer-admin" onClick={openLogin}><Shield size={18} />Login</button>}
        </nav>
      </div>}

      {AUTH_MODES[page] ? <CustomerAuthPages mode={AUTH_MODES[page]} onModeChange={(mode, emailValue) => navigateAuth(({ login: 'customerLogin', signup: 'customerSignup', forgot: 'customerForgot', verify: 'customerVerify', reset: 'customerReset' })[mode], emailValue)} onLogin={enterCustomerMenu} onBackToDashboard={() => navigateToCustomerPage('menu')} /> : page === 'offers' ? <main className="offers-area" id="offers">
        <div className="mobile-brand"><button type="button" className="mobile-menu-toggle" aria-label="Open navigation" onClick={() => setMobileMenuOpen(true)}><Menu size={21} /></button><a className="brand" href="#menu" onClick={(event) => { event.preventDefault(); setPage('menu') }}><span className="brand-mark"><ChefHat size={25} /></span><span className="brand-type"><strong>Tasty <i>Bites Pizza</i></strong><small>PIZZA KITCHEN</small></span></a><button type="button" className="mobile-action" onClick={() => navigateToCustomerPage('waiter')} aria-label="Call waiter" title="Call waiter"><ConciergeBell size={20} /></button></div>
        <div className="offers-topbar">
          <label className="offers-search"><Search size={20} /><input value={offersSearch} onChange={(event) => setOffersSearch(event.target.value)} placeholder="Search artisan pizzas..." aria-label="Search offers" />{offersSearch && <button className="icon-button subtle" onClick={() => setOffersSearch('')} aria-label="Clear offer search"><X size={16} /></button>}</label>
        </div>
        <OffersFilter active={offerFilter} setActive={setOfferFilter} counts={offerCounts} sortBy={offersSort} setSortBy={setOffersSort} open={offersFiltersOpen} setOpen={setOffersFiltersOpen} draft={offerFilterDraft} setDraft={setOfferFilterDraft} apply={() => { setOfferFacetFilters(offerFilterDraft); setOffersFiltersOpen(false) }} clear={() => { const empty = { diet: 'all', cuisine: 'all', price: 'all', rating: 'all' }; setOfferFilterDraft(empty); setOfferFacetFilters(empty) }} />
        <div className="offers-grid grid gap-4 sm:gap-5">
          {visibleOffers.map((offer) => <OfferCard key={offer.dishId} offer={offer} quantity={cart[offer.dishId] || 0} onQuantityChange={(delta) => { if (delta > 0 && !cart[offer.dishId]) { const dish = liveDishes.find((item) => item.id === offer.dishId); if (dish) setSelectedProduct({ ...dish, ...productDetails[dish.id], price: offer.price, oldPrice: offer.originalPrice }) } else setQuantity(offer.dishId, delta, null) }} />)}
          {!visibleOffers.length && <div className="offers-empty"><Search size={25} /><h2>No offers found</h2><p>Try another search or switch to a different offer filter.</p><button onClick={() => { setOffersSearch(''); setOfferFilter('All Offers') }}>Show all offers</button></div>}
        </div>
      </main> : page === 'menu' ? <main className="menu-area" id="menu">
        <div className="mobile-brand"><button type="button" className="mobile-menu-toggle" aria-label="Open navigation" onClick={() => setMobileMenuOpen(true)}><Menu size={21} /></button><a className="brand" href="#menu"><span className="brand-mark"><ChefHat size={25} /></span><span className="brand-type"><strong>Tasty <i>Bites Pizza</i></strong><small>PIZZA KITCHEN</small></span></a><button type="button" className="mobile-action" onClick={() => navigateToCustomerPage('waiter')} aria-label="Call waiter" title="Call waiter"><ConciergeBell size={20} /></button></div>
        <div className="search-row">
          <label className="search-box"><Search size={20} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search artisan pizzas..." aria-label="Search pizzas" />{query && <button aria-label="Clear search" className="icon-button subtle" onClick={() => setQuery('')}><X size={16} /></button>}</label>
        </div>
        <div className="menu-nav-row">
          <div className="category-row" role="tablist" aria-label="Menu categories">
            {liveCategories.map(({ name, icon: Icon }) => <button key={name} role="tab" aria-selected={category === name} className={`category-chip ${name === 'All' ? 'category-chip-all' : ''} ${category === name ? 'chosen' : ''}`} onClick={() => { setCategory(name); setMenuFilterDraft((draft) => ({ ...draft, category: name === 'All' ? 'all' : name })) }}><Icon size={18} strokeWidth={2} aria-hidden="true" /><span>{name}</span></button>)}
          </div>
          <div className="menu-control-group">
          <div className="menu-filter-wrap">
            <button ref={menuFilterButtonRef} className={`filter-button ${menuFilterDraft.category !== 'all' || Object.values(menuFacetFilters).some((value) => value !== 'all') || menuFiltersOpen ? 'selected' : ''}`} onClick={() => setMenuFiltersOpen((open) => !open)} aria-label="Filter menu dishes" aria-expanded={menuFiltersOpen} aria-controls="menu-filter-panel"><SlidersHorizontal size={18} /><span>Filters</span><ChevronDown size={14} className={menuFiltersOpen ? 'turned' : ''} /></button>
          </div>
          <label className="menu-sort"><ArrowUpDown size={17} /><span>Sort By</span><select value={menuSort} onChange={(event) => setMenuSort(event.target.value)} aria-label="Sort menu dishes"><option value="recommended">Recommended</option><option value="popular">Popular first</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option><option value="name">Name: A to Z</option></select><ChevronDown size={14} /></label>
          </div>
        </div>
        {menuFiltersOpen && <MenuFilterPanel panelRef={menuFilterPanelRef} draft={menuFilterDraft} setDraft={setMenuFilterDraft} clear={() => { const empty = { category: 'all', availability: 'all', price: 'all' }; setMenuFilterDraft(empty); setMenuFacetFilters({ availability: 'all', price: 'all' }); setCategory('All') }} apply={() => { setCategory(menuFilterDraft.category === 'all' ? 'All' : menuFilterDraft.category); setMenuFacetFilters({ availability: menuFilterDraft.availability, price: menuFilterDraft.price }); setMenuFiltersOpen(false) }} />}
        <div className="section-heading"><div><h1>{category === 'All' ? 'Our Pizza Menu' : category}</h1><p>Slow-fermented dough, bright ingredients, baked fresh to order.</p></div><span className="item-count">{visibleDishes.length} items</span></div>
        <div className="product-grid">
          {visibleDishes.map((dish) => (
            <article className={`product-card product-card-color-glow product-card-color-glow-${dish.id % 3}`} key={dish.id} tabIndex={0} aria-label={`View details for ${dish.name}`} aria-haspopup="dialog" onClick={(event) => { event.currentTarget.focus({ preventScroll: true }); setSelectedProduct({ ...dish, ...productDetails[dish.id] }) }} onKeyDown={(event) => { if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); setSelectedProduct({ ...dish, ...productDetails[dish.id] }) } }}>
              <div className="product-photo-wrap">
                <img className="product-photo" src={photo(dish.image, 1400)} alt={dish.name} loading={dish.id > 4 ? 'lazy' : 'eager'} decoding="async" />
                <span className={`diet-mark ${dish.veg ? 'veg' : 'nonveg'}`} title={dish.veg ? 'Vegetarian' : 'Non-vegetarian'}>{dish.veg ? <span /> : <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 1 11 10H1L6 1Z" /></svg>}</span>
                <span className="rating-badge"><Star size={15} fill="currentColor" /> 4.4</span>
                {dish.off && <span className="discount-ribbon-wrap"><i className="discount-ribbon-tail" aria-hidden="true" /><span className="discount-ribbon"><b>{dish.off}</b></span></span>}
                {dish.popular && <span className="popular-tag"><Flame size={12} fill="currentColor" /> Bestseller</span>}
                {dish.spiceLevel > 0 && <span className="pizza-spice-tag">🌶 {'●'.repeat(Math.min(3, dish.spiceLevel))}</span>}
                {dish.available === false && <span className="menu-status-badge inactive">Out of stock</span>}
              </div>
                <div className="product-copy"><h2>{dish.name}</h2><p>{dish.description}</p><div className="product-footer"><div className="price-stack"><strong>{money(cartPriceOverrides[dish.id]?.price ?? dish.price)}</strong>{dish.oldPrice && <del>{money(dish.oldPrice)}</del>}</div>{cart[dish.id] ? <div className="quantity-control" aria-label={`${dish.name} quantity`}><button onClick={(event) => { event.stopPropagation(); setQuantity(dish.id, -1) }} aria-label={`Remove one ${dish.name}`}><Minus size={15} /></button><span>{cart[dish.id]}</span><button disabled={dish.available === false} onClick={(event) => { event.stopPropagation(); setQuantity(dish.id, 1) }} aria-label={`Add one ${dish.name}`}><Plus size={15} /></button></div> : <button className="add-button" disabled={dish.available === false} onClick={(event) => { event.stopPropagation(); setSelectedProduct({ ...dish, ...productDetails[dish.id] }) }}>{dish.available === false ? 'Out of stock' : <>Customize <Plus size={15} strokeWidth={2.5} /></>}</button>}</div></div>
            </article>
          ))}
          {!visibleDishes.length && <div className="empty-menu"><span><Search size={23} /></span><h2>No pizzas found</h2><p>Try another search or adjust the category, availability, or price filters.</p><button onClick={() => { setQuery(''); setCategory('All'); const empty = { category: 'all', availability: 'all', price: 'all' }; setMenuFilterDraft(empty); setMenuFacetFilters({ availability: 'all', price: 'all' }); setMenuSort('recommended') }}>Show all pizzas</button></div>}
        </div>
      </main> : page === 'deliveryCheckout' ? <DeliveryCheckoutPage items={cartEntries.map((item) => ({ ...item, quantity: cart[item.id] }))} itemCount={itemCount} subtotal={subtotal} tax={tax} deliveryFee={deliveryFee} total={deliveryTotal} formatMoney={money} onBack={backToCart} onPlaceOrder={submitDeliveryOrder} loading={checkoutLoading} error={checkoutError} /> : page === 'deliveryConfirmation' ? <DeliveryConfirmationPage order={deliveryPlacedOrder} formatMoney={money} onTrack={() => setPage('deliveryTracking')} onSupport={() => setPage('help')} /> : page === 'deliveryTracking' ? <DeliveryTrackingPage order={deliveryPlacedOrder} formatMoney={money} onBack={() => setPage('deliveryConfirmation')} onSupport={() => setPage('help')} /> : ['payment', 'onlinePayment', 'confirmation'].includes(page) ? <DineInPaymentPage
        stage={page}
        items={cartEntries.map((item) => ({ ...item, quantity: cart[item.id] }))}
        itemCount={itemCount}
        subtotal={subtotal}
        tax={tax}
        total={subtotal + tax}
        tableNumber={checkoutTableNumber}
        paymentMethod={selectedPaymentMethod}
        onPaymentMethodChange={(method) => { setSelectedPaymentMethod(method); setCheckoutError('') }}
        onBack={backToCart}
        onContinue={() => selectedPaymentMethod === 'online' ? createOnlinePayment() : submitCounterOrder()}
        onVerify={verifyOnlinePayment}
        onOrders={() => { setPage('orders'); setOrdersPage(1) }}
        onReturnToMenu={() => { setPage('menu'); setCartOpen(false) }}
        onViewStatus={() => { setOrderQuery(String(placedOrder?.orderId || '')); setOrderTypeFilter('Dine-in'); setStatusFilter('All Status'); setOrdersPage(1); setPage('orders') }}
        onCallWaiter={() => { setPage('waiter'); setCartOpen(false) }}
        loading={checkoutLoading}
        error={checkoutError}
        paymentSession={paymentSession}
        placedOrder={placedOrder}
        formatMoney={money}
      /> : page === 'help' ? <main className="help-area" id="help">
        <div className="mobile-brand"><button type="button" className="mobile-menu-toggle" aria-label="Open navigation" onClick={() => setMobileMenuOpen(true)}><Menu size={21} /></button><a className="brand" href="#menu" onClick={(event) => { event.preventDefault(); setPage('menu') }}><span className="brand-mark"><ChefHat size={25} /></span><span className="brand-type"><strong>Tasty <i>Bites Pizza</i></strong><small>PIZZA KITCHEN</small></span></a><button type="button" className="mobile-action" onClick={() => navigateToCustomerPage('waiter')} aria-label="Call waiter" title="Call waiter"><ConciergeBell size={20} /></button></div>
        <div className="mobile-page-nav offers-mobile-page-nav"><button onClick={() => setPage('menu')}>Menu</button><button onClick={() => { setPage('orders'); setOrdersPage(1) }}>My Orders</button><button className="selected" onClick={() => setPage('help')}>Help</button></div>
        <header className="help-heading"><h1>Help &amp; <em>Support</em></h1><p>Have a question or need assistance? We’re always ready to help you.</p></header>
        <div className="help-main-grid">
          <section className="help-panel faq-panel" aria-labelledby="faq-title">
            <div className="help-panel-heading"><span className="help-heading-icon orange"><CircleHelp size={24} /></span><div><h2 id="faq-title">Frequently Asked Questions</h2><p>Find quick answers to common questions</p></div><button className="help-view-all" onClick={() => setShowAllFaqs((show) => !show)}>{showAllFaqs ? 'View Less' : 'View All'} <ArrowRight size={16} /></button></div>
            <div className="faq-list">{helpFaqs.slice(0, showAllFaqs ? helpFaqs.length : 6).map(({ question, answer, icon: Icon, tone }, index) => <article className={`faq-item ${openFaq === index ? 'open' : ''}`} key={question}>
              <button className="faq-question" aria-expanded={openFaq === index} aria-controls={`faq-answer-${index}`} onClick={() => setOpenFaq((current) => current === index ? -1 : index)}><span className={`faq-item-icon ${tone}`}><Icon size={19} /></span><strong>{question}</strong><ChevronDown size={18} className="faq-chevron" /></button>
              {openFaq === index && <p className="faq-answer" id={`faq-answer-${index}`}>{answer}</p>}
            </article>)}</div>
          </section>
          <section className="help-panel contact-panel" aria-labelledby="contact-title">
            <div className="help-panel-heading"><span className="help-heading-icon orange"><MessageCircle size={23} /></span><div><h2 id="contact-title">Contact Us</h2><p>Still need help? Get in touch with our team.</p></div></div>
            <div className="support-contact-options">
              <button className="support-contact-option green" onClick={() => setPage('waiter')}><span><ConciergeBell size={22} /></span><strong>At your table</strong><small>Call restaurant staff</small><i>Call Waiter <ArrowRight size={14} /></i></button>
              <button className="support-contact-option orange" onClick={() => { setPage('orders'); setOrdersPage(1) }}><span><PackageCheck size={22} /></span><strong>Order help</strong><small>View recent orders</small><i>My Orders <ArrowRight size={14} /></i></button>
              <a className="support-contact-option blue" href={`mailto:${supportEmail}`}><span><Mail size={22} /></span><strong>Email Us</strong><small>{supportEmail}</small><i>Send Email <ArrowRight size={14} /></i></a>
            </div>
            <div className="support-form-divider"><span>or send us a message</span></div>
            <form className="support-form" ref={supportFormRef} onSubmit={submitSupportMessage}>
              <div className="support-input-row"><label><Users size={16} /><input name="name" placeholder="Your Name" aria-label="Your name" required value={supportDraft.name} onChange={(event) => setSupportDraft((draft) => ({ ...draft, name: event.target.value }))} /></label><label><ConciergeBell size={16} /><input name="phone" type="tel" placeholder="Your Mobile Number" aria-label="Your mobile number" required value={supportDraft.phone} onChange={(event) => setSupportDraft((draft) => ({ ...draft, phone: event.target.value }))} /></label></div>
              <label><Mail size={16} /><input name="email" type="email" placeholder="Your Email (Optional)" aria-label="Your email (optional)" value={supportDraft.email} onChange={(event) => setSupportDraft((draft) => ({ ...draft, email: event.target.value }))} /></label>
              <label className="support-message-field"><MessageCircle size={16} /><textarea name="message" placeholder="Write your message here..." aria-label="Your message" required rows={3} value={supportDraft.message} onChange={(event) => setSupportDraft((draft) => ({ ...draft, message: event.target.value }))} /></label>
              <div className="support-form-footer"><span>Topic: {supportTopic}</span><button type="submit"><Send size={18} /> Send Message</button></div>
              {supportFeedback && <p className="support-feedback" role="status">{supportFeedback}</p>}
            </form>
          </section>
        </div>
        <section className="help-panel more-help-panel" aria-labelledby="more-help-title">
          <div className="help-panel-heading"><span className="help-heading-icon orange"><LifeBuoy size={23} /></span><div><h2 id="more-help-title">More Help Options</h2><p>Choose a topic and we’ll help you get to the right place</p></div></div>
          <div className="help-topic-grid">{helpTopics.map(({ title, description, icon: Icon, tone, subject }) => <button key={title} className={`help-topic ${tone}`} onClick={() => selectSupportTopic(subject)}><span className="help-topic-icon"><Icon size={23} /></span><span className="help-topic-copy"><strong>{title}</strong><small>{description}</small></span><ChevronRight size={19} /></button>)}</div>
        </section>
      </main> : page === 'waiter' ? <main className="waiter-area" id="waiter">
        <div className="mobile-brand"><button type="button" className="mobile-menu-toggle" aria-label="Open navigation" onClick={() => setMobileMenuOpen(true)}><Menu size={21} /></button><a className="brand" href="#menu" onClick={(event) => { event.preventDefault(); setPage('menu') }}><span className="brand-mark"><ChefHat size={25} /></span><span className="brand-type"><strong>Tasty <i>Bites Pizza</i></strong><small>PIZZA KITCHEN</small></span></a><button type="button" className="mobile-action" onClick={() => navigateToCustomerPage('waiter')} aria-label="Call waiter" title="Call waiter"><ConciergeBell size={20} /></button></div>
        <div className="mobile-page-nav"><button onClick={() => setPage('menu')}>Menu</button><button onClick={() => setPage('orders')}>My Orders</button><button className="selected" onClick={() => setPage('waiter')}>Call Waiter</button></div>
        <section className="waiter-card" aria-labelledby="waiter-title">
          <BellAnimation ringing={bellRinging} />
          <h1 id="waiter-title"><span>Call</span> <em>Waiter</em></h1>
          <p className="waiter-subtitle">Tap the button and our staff will be with you shortly.</p>
          {qrTableId && <p className="waiter-table">Table {qrTableId}</p>}
          <button className="waiter-call-button" onClick={callWaiter} disabled={waiterState === 'loading'}>
            {waiterState === 'loading' ? <><span className="waiter-spinner" /> Sending request…</> : <><ConciergeBell size={23} /><span>Call Waiter</span><i><ArrowRight size={22} /></i></>}
          </button>
          <div className={`waiter-feedback ${waiterState}`} role="status" aria-live="polite">
            {waiterState === 'success' ? <><strong>Waiter Called Successfully!</strong><span>{waiterMessage}</span></> : waiterState === 'error' ? <span>{waiterMessage}</span> : null}
          </div>
        </section>
      </main> : <main className="orders-area" id="orders">
        <div className="mobile-brand"><button type="button" className="mobile-menu-toggle" aria-label="Open navigation" onClick={() => setMobileMenuOpen(true)}><Menu size={21} /></button><a className="brand" href="#menu" onClick={(event) => { event.preventDefault(); setPage('menu') }}><span className="brand-mark"><ChefHat size={25} /></span><span className="brand-type"><strong>Tasty <i>Bites Pizza</i></strong><small>PIZZA KITCHEN</small></span></a><button type="button" className="mobile-action" onClick={() => navigateToCustomerPage('waiter')} aria-label="Call waiter" title="Call waiter"><ConciergeBell size={20} /></button></div>
        <div className="orders-toolbar"><label className="orders-search"><Search size={19} /><input value={orderQuery} onChange={(event) => { setOrderQuery(event.target.value); setOrdersPage(1) }} placeholder="Search by Order ID, Table No, or items..." aria-label="Search orders" />{orderQuery && <button className="icon-button subtle" aria-label="Clear search" onClick={() => setOrderQuery('')}><X size={16} /></button>}</label><label className="date-select"><CalendarDays size={18} /><select value={dateRange} onChange={(event) => setDateRange(event.target.value)} aria-label="Date range"><option>Last 30 days</option><option>Last 7 days</option><option>All time</option></select><ChevronDown size={15} /></label></div>
        <header className="orders-heading"><h1>My Orders</h1><p>View and track all your restaurant orders</p></header>
        <div className="order-summary">
          <article className="summary-card summary-total"><span className="summary-icon"><PackageCheck size={26} /></span><div><strong>{orderCounts.total}</strong><span>Total Orders</span></div><ChartIcon /></article>
          <article className="summary-card summary-complete"><span className="summary-icon"><CheckCircle2 size={29} /></span><div><strong>{orderCounts.completed}</strong><span>Completed</span></div></article>
          <article className="summary-card summary-delivered"><span className="summary-icon"><Truck size={29} /></span><div><strong>{orderCounts.delivered}</strong><span>Delivered</span></div></article>
          <article className="summary-card summary-cancelled"><span className="summary-icon"><CircleX size={29} /></span><div><strong>{orderCounts.cancelled}</strong><span>Cancelled</span></div></article>
        </div>
        <div className="orders-controls"><div className="order-type-tabs" role="tablist" aria-label="Filter by order type">{[{ label: 'All', count: orderCounts.total, icon: ListIcon }, { label: 'Dine-in', count: orderCounts.dineIn, icon: Utensils }, { label: 'Delivery', count: orderCounts.delivery, icon: Truck }].map(({ label, count, icon: Icon }) => <button key={label} className={`order-tab ${orderTypeFilter === label ? 'active' : ''}`} onClick={() => { setOrderTypeFilter(label); setOrdersPage(1) }} role="tab" aria-selected={orderTypeFilter === label}><Icon size={19} />{label} ({count})</button>)}</div><div className="order-selects"><label className="filter-select"><select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setOrdersPage(1) }} aria-label="Filter by order status"><option>All Status</option><option>Completed</option><option>Delivered</option><option>Preparing</option><option>Placed</option><option>Cancelled</option></select><ChevronDown size={15} /></label><label className="date-select date-secondary"><CalendarDays size={17} /><select value={dateRange} onChange={(event) => setDateRange(event.target.value)} aria-label="Date range"><option>Last 30 days</option><option>Last 7 days</option><option>All time</option></select><ChevronDown size={15} /></label></div></div>
        <div className="orders-table-wrap"><table className="orders-table"><thead><tr><th>#</th><th>Order ID</th><th>Type</th><th>Table / Address</th><th>Items</th><th>Amount</th><th>Date &amp; Time</th><th>Status</th><th>Actions</th></tr></thead><tbody>{pageOrders.map((order, index) => <tr key={order.id} className={order.status === 'Preparing' ? 'row-preparing' : ''}><td>{(ordersPage - 1) * 10 + index + 1}</td><td className="order-id">#{order.id}</td><td><span className={`order-kind ${order.type === 'Dine-in' ? 'kind-dine' : 'kind-delivery'}`}>{order.type === 'Dine-in' ? <Utensils size={15} /> : <House size={15} />}{order.type}</span></td><td className="order-place">{order.place}</td><td><div className="order-thumbs">{order.items.map((dishId) => { const dish = liveDishes.find((item) => item.id === dishId) || liveDishes[0]; return <img key={dishId} src={photo(dish?.image, 90)} alt={dish?.name || 'Pizza'} title={dish?.name || 'Pizza'} /> })}{order.extra > 0 && <span>+{order.extra}</span>}</div><small className="order-item-count">{order.items.length + order.extra} items</small></td><td className="order-amount">{money(order.amount)}</td><td className="order-date">{order.date}<small>{order.time}</small></td><td><StatusBadge status={order.status} /></td><td><button className="view-order" onClick={() => { setSelectedOrder(order); setCancelConfirmOpen(false); setCancelError(''); setCancelSuccess('') }}><Eye size={16} />View <ChevronRight size={16} /></button></td></tr>)}{!pageOrders.length && <tr><td colSpan="9"><div className="orders-empty"><Search size={22} /><strong>No matching orders</strong><span>Try another search or change your filters.</span><button onClick={() => { setOrderQuery(''); setOrderTypeFilter('All'); setStatusFilter('All Status') }}>Clear filters</button></div></td></tr>}</tbody></table></div>
        <div className="orders-pagination"><span>Showing {filteredOrders.length ? (ordersPage - 1) * 10 + 1 : 0}–{Math.min(ordersPage * 10, filteredOrders.length)} of {filteredOrders.length} orders</span><div><button aria-label="Previous page" disabled={ordersPage === 1} onClick={() => setOrdersPage((n) => n - 1)}><ChevronLeft size={18} /></button>{filteredOrders.length > 10 ? <><button className={ordersPage === 1 ? 'page-current' : ''} aria-current={ordersPage === 1 ? 'page' : undefined} onClick={() => setOrdersPage(1)}>1</button><button className={ordersPage === 2 ? 'page-current' : ''} aria-current={ordersPage === 2 ? 'page' : undefined} onClick={() => setOrdersPage(2)}>2</button></> : <button className="page-current" aria-current="page">1</button>}<button aria-label="Next page" disabled={ordersPage * 10 >= filteredOrders.length} onClick={() => setOrdersPage((n) => n + 1)}><ChevronRight size={18} /></button></div></div>
      </main>}

      <aside className={`cart-panel ${cartOpen ? 'cart-panel-open' : ''} ${page === 'orders' || page === 'help' || page === 'adminLogin' || Boolean(AUTH_MODES[page]) || ['payment', 'onlinePayment', 'confirmation', 'deliveryCheckout', 'deliveryConfirmation', 'deliveryTracking'].includes(page) ? 'cart-panel-hidden' : ''}`} id="cart" aria-label="Your cart">
        <div className="cart-header"><div><span className="cart-icon" ref={cartIconRef}><ShoppingCart size={24} /></span><h2>Your Cart <small>({itemCount} {itemCount === 1 ? 'item' : 'items'})</small></h2></div><div className="cart-header-actions">{itemCount > 0 && <button className="clear-button" onClick={clearCart}><Trash2 size={15} /> Clear All</button>}<button className="icon-button close-cart" aria-label="Close cart" onClick={() => setCartOpen(false)}><X size={19} /></button></div></div>
        <div className="cart-content">
          <div className="cart-scroll">
          {cartEntries.length ? <div className="cart-items">{cartEntries.map((dish) => <article className="cart-item" key={dish.id}><img src={photo(dish.image, 180)} alt="" /><div className="cart-item-main"><div className="cart-item-title"><div><h3>{dish.name}</h3><strong>{money(cartPriceOverrides[dish.id]?.price ?? dish.price)}</strong></div><button className="remove-item" aria-label={`Remove ${dish.name}`} onClick={() => setQuantity(dish.id, -cart[dish.id])}><Trash2 size={17} /></button></div><p>{dish.description}</p>{cartPriceOverrides[dish.id]?.customization && <small className="cart-customization">{cartPriceOverrides[dish.id].customization.size} · {cartPriceOverrides[dish.id].customization.crust}{cartPriceOverrides[dish.id].customization.toppings?.length ? ` · ${cartPriceOverrides[dish.id].customization.toppings.join(', ')}` : ''} · {cartPriceOverrides[dish.id].customization.spice}</small>}<div className="quantity-control cart-quantity"><button onClick={() => setQuantity(dish.id, -1)} aria-label={`Remove one ${dish.name}`}><Minus size={14} /></button><span>{cart[dish.id]}</span><button onClick={() => setQuantity(dish.id, 1)} aria-label={`Add one ${dish.name}`}><Plus size={14} /></button></div></div></article>)}</div> : <div className="cart-empty"><span><ShoppingCart size={26} /></span><h3>Your cart is waiting</h3><p>Choose a pizza from our menu to get started.</p></div>}

          <label className="instructions-label" htmlFor="instructions"><span><Pencil size={15} /> Special Instructions <small>(Optional)</small></span><span className="char-count">{instructions.length}/200</span></label>
          <textarea id="instructions" maxLength={200} value={instructions} onChange={(event) => setInstructions(event.target.value)} placeholder="e.g. Less spicy, no onion, extra chutney..." />

          <h3 className="order-heading">Order Type</h3>
          <div className="order-types">
            {[{ name: 'Dine-in', caption: 'We will serve at your table', icon: Utensils }, { name: 'Home Delivery', caption: 'Get it delivered to your address', icon: ShoppingCart }].map(({ name, caption, icon: Icon }) => <button key={name} className={`order-type ${orderType === name ? 'order-selected' : ''}`} onClick={() => setOrderType(name)} aria-pressed={orderType === name}><Icon size={31} /><span><strong>{name}</strong><small>{caption}</small></span><i className="radio"><Check size={11} /></i></button>)}
          </div>

          <section className="bill-card"><h3><span><span className="bill-icon"><Pencil size={17} /></span>Bill Details</span><small>INR</small></h3><div><span>Item Total ({itemCount} {itemCount === 1 ? 'item' : 'items'})</span><strong>{money(subtotal)}</strong></div><div><span>GST (5%)</span><strong>{money(tax)}</strong></div><div className="bill-total"><span>Total Amount</span><strong>{money(subtotal + tax)}</strong></div></section>
          </div>
          <div className="cart-checkout">
            <button className="place-order" onClick={placeOrder}>{itemCount ? `Place Order · ${money(subtotal + tax)}` : 'Add items to order'} <ArrowRight size={21} /></button>
            <p className="secure-note"><Check size={13} /> You can review your order before it’s sent</p>
          </div>
        </div>
      </aside>
      {cartOpen && <button className="cart-scrim" aria-label="Close cart overlay" onClick={() => setCartOpen(false)} />}
      {selectedProduct && <ProductDetailsErrorBoundary onClose={() => setSelectedProduct(null)}><Suspense fallback={<div className="product-modal-loading" role="status">Loading product details…</div>}><ProductDetailsModal key={selectedProduct.id} product={liveDishes.find((dish) => dish.id === selectedProduct.id) || selectedProduct} quantityInCart={cart[selectedProduct.id] || 0} cartIconRef={cartIconRef} onAddToCart={addProductFromDetails} onClose={() => setSelectedProduct(null)} /></Suspense></ProductDetailsErrorBoundary>}
      {selectedOrder && <div className="order-modal-backdrop" onClick={() => { if (!cancelConfirmOpen) setSelectedOrder(null) }}>
        <section className="order-modal" role="dialog" aria-modal="true" aria-labelledby="order-modal-title" onClick={(event) => event.stopPropagation()}>
          <button className="icon-button modal-close" onClick={() => { setSelectedOrder(null); setCancelConfirmOpen(false) }} aria-label="Close order details"><X size={19} /></button>
          <span className="modal-order-icon"><PackageCheck size={25} /></span>
          <h2 id="order-modal-title">Order #{selectedOrder.id}</h2>
          <StatusBadge status={selectedOrder.status} />
          <div className="modal-meta"><span>{selectedOrder.type}</span><span>{selectedOrder.place}</span><span>{selectedOrder.date} · {selectedOrder.time}</span></div>
          <div className="modal-dishes">{selectedOrder.items.map((dishId, index) => { const dish = liveDishes.find((item) => item.id === dishId) || liveDishes[0]; return <div key={`${dishId}-${index}`}><img src={photo(dish?.image, 100)} alt="" /><span>{dish?.name || 'Pizza'}</span><strong>{money(cartPriceOverrides[dish?.id]?.price ?? dish?.price ?? 0)}</strong></div> })}</div>
          <div className="modal-total"><span>Order total</span><strong>{money(selectedOrder.amount)}</strong></div>
          {cancelSuccess && <p className="order-cancel-success" role="status"><CheckCircle2 size={17} />{cancelSuccess}</p>}
          {cancelError && !cancelConfirmOpen && <p className="order-cancel-error" role="alert">{cancelError}</p>}
          <div className={`order-modal-actions ${String(selectedOrder.status).toLowerCase() === 'preparing' ? 'can-cancel' : ''}`}>
            {String(selectedOrder.status).toLowerCase() === 'preparing' && <button ref={cancelTriggerRef} className="modal-cancel-order" type="button" onClick={() => { setCancelError(''); setCancelConfirmOpen(true) }}><Trash2 size={16} />Cancel Order</button>}
            <button ref={orderDoneRef} className="modal-done" type="button" onClick={() => setSelectedOrder(null)}>Done</button>
          </div>
          {cancelConfirmOpen && <div className="cancel-confirm-backdrop" onClick={(event) => { if (event.target === event.currentTarget && !cancelLoading) setCancelConfirmOpen(false) }}>
            <section ref={cancelDialogRef} className="cancel-confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="cancel-confirm-title" aria-describedby="cancel-confirm-description" onClick={(event) => event.stopPropagation()}>
              <span className="cancel-confirm-icon"><Trash2 size={21} /></span>
              <h3 id="cancel-confirm-title">Cancel this order?</h3>
              <p id="cancel-confirm-description">Are you sure you want to cancel this order? This action cannot be undone.</p>
              {cancelError && <p className="order-cancel-error" role="alert">{cancelError}</p>}
              <div className="cancel-confirm-actions">
                <button type="button" className="keep-order-button" onClick={() => { if (!cancelLoading) { setCancelConfirmOpen(false); setCancelError('') } }} disabled={cancelLoading}>Keep Order</button>
                <button type="button" className="confirm-cancel-button" onClick={requestOrderCancellation} disabled={cancelLoading}>{cancelLoading ? <><span className="cancel-spinner" />Cancelling…</> : 'Yes, Cancel Order'}</button>
              </div>
            </section>
          </div>}
        </section>
      </div>}
      {profileOpen && <div className="profile-backdrop" onClick={(event) => { if (event.target === event.currentTarget) setProfileOpen(false) }}>
        <section className="customer-profile-card" role="dialog" aria-modal="true" aria-labelledby="customer-profile-name">
          <button className="icon-button profile-close" type="button" aria-label="Close profile" onClick={() => setProfileOpen(false)}><X size={19} /></button>
          <div className="profile-cover"><span className="profile-pizza-doodle profile-pizza-one"><PizzaSliceIcon size={42} /></span><span className="profile-pizza-doodle profile-pizza-two"><PizzaSliceIcon size={34} /></span></div>
          {profileLoading ? <div className="profile-loading"><span className="profile-spinner" />Loading your profile…</div> : profileError ? <div className="profile-error" role="alert">{profileError}<button type="button" onClick={openCustomerProfile}>Try again</button></div> : <>
            <div className="profile-identity"><span className="profile-avatar"><UserRound size={36} strokeWidth={1.8} /><i /></span><h2 id="customer-profile-name">{customerProfile?.fullName || 'Your Profile'}</h2><span className={`profile-status-pill ${customerProfile?.emailVerified ? 'verified' : ''}`}><CheckCircle2 size={14} />{customerProfile?.emailVerified ? 'Verified account' : 'Account active'}</span></div>
            <section className="profile-info-panel" aria-labelledby="profile-info-title"><h3 id="profile-info-title"><UserRound size={17} />Account details<span />{!profileEditing && <button type="button" className="profile-edit-button" onClick={() => { setProfileDraft({ fullName: customerProfile?.fullName || '', phone: customerProfile?.phone || '' }); setProfileEditing(true); setProfileError('') }}><Pencil size={14} />Edit</button>}</h3>
              {profileEditing ? <form className="profile-edit-form" onSubmit={saveCustomerProfile}>
                <label>Full name<input required minLength={2} maxLength={100} value={profileDraft.fullName} onChange={(event) => setProfileDraft((draft) => ({ ...draft, fullName: event.target.value }))} /></label>
                <label>Phone number<input required type="tel" pattern="[+]?[0-9 ()-]{8,20}" value={profileDraft.phone} onChange={(event) => setProfileDraft((draft) => ({ ...draft, phone: event.target.value }))} /></label>
                <p className="profile-email-readonly"><Mail size={16} /><span>Email address</span><strong>{customerProfile?.email || '—'}</strong></p>
                {profileError && <p className="profile-form-error" role="alert">{profileError}</p>}
                <div className="profile-edit-actions"><button type="button" onClick={() => { setProfileEditing(false); setProfileError('') }}>Cancel</button><button type="submit" disabled={profileSaving}>{profileSaving ? 'Saving…' : 'Save changes'}</button></div>
              </form> : <>
                <div className="profile-info-row"><Mail size={17} /><span>Email address</span><strong>{customerProfile?.email || '—'}</strong></div>
                <div className="profile-info-row"><ConciergeBell size={17} /><span>Phone number</span><strong>{customerProfile?.phone || 'Not added'}</strong></div>
                <div className="profile-info-row"><CalendarDays size={17} /><span>Member since</span><strong>{customerProfile?.createdAt ? new Date(customerProfile.createdAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'}</strong></div>
              </>}
            </section>
            <section className="profile-activity"><h3><ChartNoAxesColumnIncreasing size={18} />Your activity</h3><div><PackageCheck size={20} /><strong>{Number(customerProfile?.orderCount || 0)}</strong><span>Total orders</span></div></section>
            <button className="profile-logout" type="button" onClick={logoutCustomer}><LogOut size={18} />Log out</button>
          </>}
        </section>
      </div>}
      {mobileBottomNavVisible && <MobileBottomNav activeTab={mobileBottomNavActiveTab} cartQuantity={itemCount} onNavigate={handleMobileBottomNavigation} />}
      {notice && <div className="toast" role="status"><span><Check size={16} /></span>{notice}</div>}
    </div>
  )
}

export default App
