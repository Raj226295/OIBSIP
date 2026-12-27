import { useEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { ArrowDownUp, Check, ChevronDown, Copy, Download, Grid2X2, List, Pencil, Plus, Search, SlidersHorizontal, Star, Trash2, Upload, X, Pizza } from 'lucide-react'
import './MenuManagementPage.css'
import { migratePizzaProducts, pizzaCategories } from './menuData.js'
import { apiRequest, fetchProducts } from './lib/api.js'

const seedCategories = pizzaCategories
const categoryIcons = { Pizza }
const photo = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=700&q=85`
const storageRead = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) || fallback } catch { return fallback } }
const normalizeProducts = (items) => items.map((product) => {
  const discount = Number(product.discount || 0)
  if (!discount || product.oldPrice) return product
  const basePrice = Number(product.price)
  const price = Math.max(1, Math.round(basePrice * (1 - Math.min(99, discount) / 100)))
  return { ...product, basePrice, price, oldPrice: basePrice, off: `${Math.min(99, discount)}% OFF` }
})
const blankForm = (category = 'Veg Pizza') => ({ name: '', description: '', category, price: '', discount: '', image: '', veg: category === 'Veg Pizza', active: true, available: true, featured: false, tag: '', customizationJson: JSON.stringify({ sizes: { Regular: 0, Medium: 100, Large: 200 }, crusts: { 'Thin Crust': 0, 'Classic Hand Tossed': 0, 'Pan Pizza': 30, 'Cheese Burst': 80, 'Wheat Crust': 40 }, extraToppings: { 'Extra Cheese': 45, Jalapeños: 35, Olives: 35, Capsicum: 25, Onion: 20, Corn: 25, Mushroom: 35, Paneer: 50, Chicken: 60 } }, null, 2) })
const toCsv = (items) => [['name', 'category', 'price', 'active', 'featured', 'veg', 'description'], ...items.map((p) => [p.name, p.category, p.price, p.active, p.featured, p.veg, p.description || ''])].map((row) => row.map((value) => `"${String(value ?? '').replaceAll('"', '""')}"`).join(',')).join('\r\n')

export default function MenuManagementPage() {
  const [products, setProducts] = useState(() => normalizeProducts(migratePizzaProducts(storageRead('tastybites-menu-products', null)).map((product) => ({ ...product, image: product.image?.startsWith('http') || product.image?.startsWith('data:') ? product.image : photo(product.image) }))))
  const [backendReady, setBackendReady] = useState(false)
  const [categories] = useState(seedCategories)
  const [category, setCategory] = useState('All Items')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('All Status')
  const [sort, setSort] = useState('Newest First')
  const [view, setView] = useState('grid')
  const [selected, setSelected] = useState([])
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState(blankForm())
  const [notice, setNotice] = useState('')
  const pageRef = useRef(null)
  const importRef = useRef(null)
  const toast = (message) => { setNotice(message); window.setTimeout(() => setNotice(''), 2600) }
  const productPayload = (item) => ({ name: item.name, category: item.category === 'Non-Veg Pizza' ? 'Non-Veg Pizza' : 'Veg Pizza', price: Number(item.price), basePrice: Number(item.basePrice ?? item.price), oldPrice: item.oldPrice ?? null, discount: Number(item.discount || 0), off: item.off || '', description: item.description || '', detailDescription: item.detailDescription || item.description || '', image: item.image || '', gallery: item.gallery || [], active: item.active !== false, available: item.available !== false, featured: !!item.featured, popular: !!item.popular, tag: item.tag || '', spiceLevel: Number(item.spiceLevel || 0), rating: Number(item.rating || 4.5), reviewCount: Number(item.reviewCount || 0), sizes: item.sizes || {}, crusts: item.crusts || {}, extraToppings: item.extraToppings || {}, imageAlt: item.imageAlt || item.name })
  useEffect(() => { localStorage.setItem('tastybites-menu-products', JSON.stringify(products)); window.dispatchEvent(new Event('tastybites-menu-updated')) }, [products])
  useEffect(() => { localStorage.setItem('tastybites-menu-categories', JSON.stringify(categories)); window.dispatchEvent(new Event('tastybites-menu-updated')) }, [categories])
  useEffect(() => {
    let active = true
    fetchProducts(true).then(async ({ products: rows }) => {
      let synced = rows
      const localCustomProducts = migratePizzaProducts(storageRead('tastybites-menu-products', null)).filter((product) => !/^pizza-\d+$/.test(String(product.id)))
      for (const product of localCustomProducts) {
        if (synced.some((existing) => existing.name.toLowerCase() === product.name.toLowerCase() && existing.category === product.category)) continue
        try { const created = await apiRequest('/admin/products', { method: 'POST', body: JSON.stringify(productPayload(product)) }); synced = [...synced, created.product] } catch { /* keep database copy when a local row already conflicts */ }
      }
      if (active) { setProducts(normalizeProducts(synced.map((product) => ({ ...product, image: product.image?.startsWith('http') || product.image?.startsWith('data:') ? product.image : photo(product.image) })))); setBackendReady(true) }
    }).catch((error) => { if (active) toast(`Database is offline; local menu is active. ${error.message}`) })
    return () => { active = false }
  }, [])
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    const ctx = gsap.context(() => gsap.fromTo('.menu-product-card', { y: 10, opacity: 0 }, { y: 0, opacity: 1, duration: .3, stagger: .035, ease: 'power2.out' }), pageRef)
    return () => ctx.revert()
  }, [category, view])
  const count = (name) => products.filter((p) => name === 'All Items' || p.category === name).length
  const visible = useMemo(() => {
    const result = products.filter((p) => (category === 'All Items' || p.category === category) && (status === 'All Status' || (status === 'Active' ? p.active : !p.active)) && `${p.name} ${p.category}`.toLowerCase().includes(search.toLowerCase()))
    return result.sort((a, b) => sort === 'Newest First' ? b.created - a.created : sort === 'Oldest First' ? a.created - b.created : sort === 'Price Low to High' ? a.price - b.price : sort === 'Price High to Low' ? b.price - a.price : sort === 'Name A–Z' ? a.name.localeCompare(b.name) : sort === 'Name Z–A' ? b.name.localeCompare(a.name) : 0)
  }, [products, category, status, search, sort])
  const openProduct = (product) => { setForm(product ? { ...blankForm(product.category), ...product, customizationJson: JSON.stringify({ sizes: product.sizes || {}, crusts: product.crusts || {}, extraToppings: product.extraToppings || {} }, null, 2), price: product.basePrice ?? (product.oldPrice && product.discount ? product.oldPrice : product.price) } : blankForm(categories[0]?.name || '')); setModal({ type: 'product', id: product?.id || null }) }
  const saveProduct = async (event) => {
    event.preventDefault()
    const basePrice = Number(form.price)
    const discount = Math.min(99, Math.max(0, Number(form.discount || 0)))
    const salePrice = discount ? Math.max(1, Math.round(basePrice * (1 - discount / 100))) : basePrice
    let customization
    try { customization = JSON.parse(form.customizationJson || '{}') } catch { return toast('Customization pricing must be valid JSON') }
    const item = { ...form, ...customization, category: form.category === 'Non-Veg Pizza' ? 'Non-Veg Pizza' : 'Veg Pizza', veg: form.category !== 'Non-Veg Pizza', basePrice, price: salePrice, oldPrice: discount ? basePrice : null, discount, off: discount ? `${discount}% OFF` : '' }
    if (!item.name.trim() || !item.category || !item.image || !Number.isFinite(item.price) || item.price <= 0) return toast('Product name, category, price, and an image from your files are required')
    try {
      if (backendReady) {
        const dbId = products.find((product) => product.id === modal.id)?._id
        const result = modal.id ? await apiRequest(`/admin/products/${dbId}`, { method: 'PUT', body: JSON.stringify(productPayload(item)) }) : await apiRequest('/admin/products', { method: 'POST', body: JSON.stringify(productPayload(item)) })
        if (modal.id) setProducts((list) => list.map((product) => product.id === modal.id ? { ...result.product, image: result.product.image } : product))
        else setProducts((list) => [{ ...result.product, image: result.product.image }, ...list])
      } else if (modal.id) setProducts((list) => list.map((p) => p.id === modal.id ? { ...p, ...item } : p))
      else setProducts((list) => [{ ...item, id: `p${Date.now()}`, created: Date.now() }, ...list])
    } catch (error) { return toast(`Could not save product: ${error.message}`) }
    setModal(null); toast(modal.id ? 'Menu item updated' : 'Menu item added')
  }
  const duplicate = async (product) => { const copy = { ...product, name: `${product.name} (Copy)`, active: false, created: Date.now() }; try { const result = backendReady ? await apiRequest('/admin/products', { method: 'POST', body: JSON.stringify(productPayload(copy)) }) : { product: { ...copy, id: `p${Date.now()}` } }; setProducts((list) => [result.product, ...list]); toast('Draft copy created') } catch (error) { toast(`Could not duplicate product: ${error.message}`) } }
  const toggle = async (id, field) => {
    const product = products.find((item) => item.id === id)
    if (!product) return
    const changed = { ...product, [field]: !product[field] }
    try {
      if (backendReady) { const updated = await apiRequest(`/admin/products/${product._id}`, { method: 'PUT', body: JSON.stringify(productPayload(changed)) }); setProducts((list) => list.map((item) => item.id === id ? updated.product : item)) }
      else setProducts((list) => list.map((item) => item.id === id ? changed : item))
    } catch (error) { toast(`Could not update product: ${error.message}`) }
  }
  const exportCsv = () => { const blob = new Blob([toCsv(products)], { type: 'text/csv;charset=utf-8' }); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = 'tasty-bites-menu.csv'; link.click(); URL.revokeObjectURL(url) }
  const importCsv = async (event) => {
    const file = event.target.files?.[0]; event.target.value = ''; if (!file) return
    const text = await file.text(); const lines = text.split(/\r?\n/).filter(Boolean)
    const parse = (line) => { const values = []; let value = ''; let quoted = false; for (let i = 0; i < line.length; i++) { const c = line[i]; if (c === '"' && line[i + 1] === '"' && quoted) { value += '"'; i++ } else if (c === '"') quoted = !quoted; else if (c === ',' && !quoted) { values.push(value); value = '' } else value += c } values.push(value); return values }
    if (lines.length < 2) { toast('CSV has no product rows'); return }
    const headers = parse(lines[0]).map((h) => h.trim().toLowerCase()); const rows = lines.slice(1).map(parse)
    const added = rows.map((row) => Object.fromEntries(headers.map((header, i) => [header, row[i] ?? '']))).filter((row) => row.name?.trim() && Number(row.price) > 0).map((row, index) => { const veg = String(row.veg).toLowerCase() !== 'false'; const productCategory = veg ? 'Veg Pizza' : 'Non-Veg Pizza'; return { ...blankForm(productCategory), ...row, category: productCategory, price: Number(row.price), active: String(row.active).toLowerCase() !== 'false', featured: String(row.featured).toLowerCase() === 'true', veg, id: `imp-${Date.now()}-${index}`, created: Date.now() } })
    try { const imported = backendReady ? (await Promise.all(added.map(async (product) => (await apiRequest('/admin/products', { method: 'POST', body: JSON.stringify(productPayload(product)) })).product))) : added; setProducts((list) => [...imported, ...list]); toast(`Imported ${imported.length} item${imported.length === 1 ? '' : 's'}${imported.length < rows.length ? `; skipped ${rows.length - imported.length} invalid row(s)` : ''}`) } catch (error) { toast(`Import stopped: ${error.message}`) }
  }
  const onImage = (event) => { const file = event.target.files?.[0]; event.target.value = ''; if (!file) return; if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 5_000_000) return toast('Choose a JPG, PNG, or WebP image smaller than 5 MB'); const reader = new FileReader(); reader.onload = () => setForm((f) => ({ ...f, image: reader.result, imageName: file.name })); reader.onerror = () => toast('Could not read that image file'); reader.readAsDataURL(file) }
  const bulk = async (action, value) => {
    if (action === 'Delete') return setModal({ type: 'deleteSelected' })
    const selectedProducts = products.filter((product) => selected.includes(product.id))
    try {
      if (backendReady) await Promise.all(selectedProducts.map((product) => apiRequest(`/admin/products/${product._id}`, { method: 'PUT', body: JSON.stringify(productPayload({ ...product, ...(action === 'Activate' ? { active: true } : action === 'Deactivate' ? { active: false } : { category: value }) })) })))
      setProducts((list) => list.map((product) => !selected.includes(product.id) ? product : action === 'Activate' ? { ...product, active: true } : action === 'Deactivate' ? { ...product, active: false } : { ...product, category: value, veg: value === 'Veg Pizza' }))
      setSelected([]); toast(`${selected.length} items updated`)
    } catch (error) { toast(`Could not update selected products: ${error.message}`) }
  }
  const removeProduct = async (id) => {
    const product = products.find((item) => item.id === id)
    try { if (backendReady && product?._id) await apiRequest(`/admin/products/${product._id}`, { method: 'DELETE' }); setProducts((list) => list.filter((item) => item.id !== id)); setModal(null); toast('Menu item deleted') }
    catch (error) { toast(`Could not delete product: ${error.message}`) }
  }
  const removeSelectedProducts = async () => {
    try { const items = products.filter((product) => selected.includes(product.id)); if (backendReady) await Promise.all(items.map((product) => apiRequest(`/admin/products/${product._id}`, { method: 'DELETE' }))); setProducts((list) => list.filter((product) => !selected.includes(product.id))); setSelected([]); setModal(null); toast('Selected products deleted') }
    catch (error) { toast(`Could not delete selected products: ${error.message}`) }
  }
  const categoryTabs = [{ name: 'All Items', emoji: '🍟' }, ...categories]

  return <div className="menu-management-page" ref={pageRef}>
    <div className="menu-page-header"><div><h1>Menu Management</h1><p>Add, edit, and manage your restaurant menu items</p></div><div className="menu-header-actions"><button className="menu-outline-button" onClick={() => setModal({ type: 'bulk' })}><Upload size={17}/>Import/Export<ChevronDown size={15}/></button><button className="menu-outline-button" onClick={() => setModal({ type: 'bulkActions' })}><SlidersHorizontal size={17}/>Bulk Actions<ChevronDown size={15}/></button><button className="menu-primary-button" onClick={() => openProduct(null)}><Plus size={19}/>Add New Item</button></div></div>
    <div className="menu-category-tabs" role="tablist" aria-label="Menu categories">{categoryTabs.map((item) => { const Icon = categoryIcons[item.iconName]; return <button key={item.name} role="tab" aria-selected={category === item.name} className={category === item.name ? 'active' : ''} onClick={() => setCategory(item.name)}>{item.iconImage ? <img className="menu-tab-emoji" src={item.iconImage} alt=""/> : Icon ? <Icon className="menu-tab-emoji" size={22}/> : <span className="menu-tab-emoji">{item.emoji}</span>}<span>{item.name}</span><b>{count(item.name)}</b></button>})}</div>
    <div className="menu-filter-toolbar"><label className="menu-search"><Search size={17}/><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search food items..."/></label><label className="menu-select"><select aria-label="Category filter" value={category === 'All Items' ? 'All Categories' : category} onChange={(e) => setCategory(e.target.value === 'All Categories' ? 'All Items' : e.target.value)}><option>All Categories</option>{categories.map((c) => <option key={c.name}>{c.name}</option>)}</select><ChevronDown size={15}/></label><label className="menu-select"><select aria-label="Availability filter" value={status} onChange={(e) => setStatus(e.target.value)}>{['All Status', 'Active', 'Inactive'].map((s) => <option key={s}>{s}</option>)}</select><ChevronDown size={15}/></label><label className="menu-select menu-sort"><ArrowDownUp size={16}/><select aria-label="Sort menu items" value={sort} onChange={(e) => setSort(e.target.value)}>{['Newest First', 'Oldest First', 'Price Low to High', 'Price High to Low', 'Name A–Z', 'Name Z–A'].map((s) => <option key={s}>{s}</option>)}</select><ChevronDown size={15}/></label><div className="menu-view-switch"><button className={view === 'grid' ? 'active' : ''} onClick={() => setView('grid')}><Grid2X2 size={16}/>Grid View</button><button className={view === 'list' ? 'active' : ''} onClick={() => setView('list')}><List size={16}/>List View</button></div></div>
    {selected.length > 0 && <div className="menu-selection-bar"><b>{selected.length} selected</b><button onClick={() => bulk('Activate')}>Activate</button><button onClick={() => bulk('Deactivate')}>Deactivate</button><label>Move to <select onChange={(e) => e.target.value && bulk('Move', e.target.value)} defaultValue=""><option value="" disabled>Category</option>{categories.map((c) => <option key={c.name}>{c.name}</option>)}</select></label><button className="danger" onClick={() => bulk('Delete')}>Delete</button><button onClick={() => setSelected([])} aria-label="Clear selection"><X size={16}/></button></div>}
    <div className="menu-products-workspace"><aside className="menu-categories-panel"><div className="menu-categories-heading"><h2>Categories</h2></div><div className="menu-category-list">{categoryTabs.map((item) => { const Icon = categoryIcons[item.iconName]; return <div className={`menu-category-row ${category === item.name ? 'selected' : ''}`} key={item.name}><button className="menu-category-main" onClick={() => setCategory(item.name)}>{item.iconImage ? <img className="menu-category-emoji menu-category-upload-icon" src={item.iconImage} alt=""/> : Icon ? <span className="menu-category-emoji"><Icon size={20}/></span> : <span className="menu-category-emoji">{item.emoji}</span>}<span><b>{item.name}</b><small>{count(item.name)} items</small></span></button></div>})}</div></aside>
      <section className={`menu-product-area ${view === 'list' ? 'list-view' : ''}`} aria-label="Menu items">{visible.length ? <div className="menu-product-grid">{visible.map((product) => <article className="product-card menu-admin-customer-card" key={product.id}>
        <div className="product-photo-wrap menu-admin-photo-wrap"><img className="product-photo" src={product.image || photo('photo-1547592180-85f173990554')} alt={product.name} loading="lazy" onError={(e) => { e.currentTarget.src = photo('photo-1547592180-85f173990554') }}/>
          <span className={`diet-mark ${product.veg === false ? 'nonveg' : 'veg'}`} title={product.veg === false ? 'Non-vegetarian' : 'Vegetarian'}>{product.veg === false ? <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 1 11 10H1L6 1Z"/></svg> : <span/>}</span>
          {Number(product.rating) > 0 && <span className="rating-badge"><Star size={15} fill="currentColor"/>{Number(product.rating).toFixed(1)}</span>}
          {product.oldPrice && Number(product.oldPrice) > Number(product.price) && <span className="discount-ribbon-wrap"><i className="discount-ribbon-tail" aria-hidden="true"/><span className="discount-ribbon"><b>{product.off || (product.discount ? `${product.discount}% OFF` : `${Math.round((1-Number(product.price)/Number(product.oldPrice))*100)}% OFF`)}</b></span></span>}
          {(product.popular || product.tag === 'Popular') && <span className="popular-tag"><Star size={12} fill="currentColor"/>Popular</span>}
          <span className={`menu-status-badge ${product.active ? '' : 'inactive'}`}>{product.active ? 'Active' : 'Inactive'}</span>
          <label className="menu-card-select"><input type="checkbox" checked={selected.includes(product.id)} onChange={() => setSelected((list) => list.includes(product.id) ? list.filter((id) => id !== product.id) : [...list, product.id])}/><span className="sr-only">Select {product.name}</span></label>
        </div>
        <div className="product-copy menu-admin-product-copy"><h2 title={product.name}>{product.name}</h2><p>{product.description || product.category}</p><div className="product-footer menu-admin-product-footer"><div className="price-stack"><strong>₹{Number(product.price).toLocaleString('en-IN')}</strong>{product.oldPrice && Number(product.oldPrice) > Number(product.price) && <del>₹{Number(product.oldPrice).toLocaleString('en-IN')}</del>}</div>
          <div className="menu-admin-card-actions"><button className={`menu-status-toggle ${product.active ? 'on' : ''}`} role="switch" aria-checked={product.active} aria-label={`${product.active ? 'Deactivate' : 'Activate'} ${product.name}`} onClick={() => toggle(product.id, 'active')}><i/></button><span>{product.active ? 'Active' : 'Inactive'}</span><div className="menu-card-action-buttons"><button aria-label={`Edit ${product.name}`} onClick={() => openProduct(product)}><Pencil size={16}/></button><button aria-label={`Duplicate ${product.name}`} onClick={() => duplicate(product)}><Copy size={16}/></button><button aria-label={`Delete ${product.name}`} className="delete" onClick={() => setModal({ type: 'deleteProduct', id: product.id })}><Trash2 size={16}/></button></div></div>
        </div></div></article>)}</div> : <div className="menu-empty-state"><Search size={26}/><b>No menu items found</b><span>Try adjusting your search or filters.</span></div>}</section>
    </div>
    <p className="menu-demo-note">Demo menu data · changes are saved in this browser and are not synced to a backend.</p>
    {notice && <div className="menu-toast" role="status">{notice}</div>}
    <input ref={importRef} className="sr-only" type="file" accept=".csv,text/csv" onChange={importCsv}/>
    {modal && <div className="menu-modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setModal(null) }}><section className="menu-modal" role="dialog" aria-modal="true" aria-labelledby="menu-modal-title">
      {modal.type === 'product' && <><header><div><h2 id="menu-modal-title">{modal.id ? 'Edit menu item' : 'Add menu item'}</h2><p>Enter the details customers will see on your menu.</p></div><button onClick={() => setModal(null)} aria-label="Close"><X size={19}/></button></header><form onSubmit={saveProduct}><label>Product name<input required maxLength={80} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}/></label><label>Description<textarea rows="3" value={form.description || ''} onChange={(e) => setForm({ ...form, description: e.target.value })}/></label><div className="menu-form-two"><label>Category<select required value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value, veg: e.target.value === 'Veg Pizza' })}>{categories.map((c) => <option key={c.name}>{c.name}</option>)}</select></label><label>Price (₹)<input required type="number" min="1" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })}/></label></div><div className="menu-form-two"><label>Discount (%)<input type="number" min="0" max="100" value={form.discount || ''} onChange={(e) => setForm({ ...form, discount: e.target.value })}/></label><label>Label<select value={form.tag || ''} onChange={(e) => setForm({ ...form, tag: e.target.value })}><option value="">None</option><option>Bestseller</option><option>Popular</option></select></label></div><div className="menu-file-upload"><span className="menu-file-upload-title">Product image <small>(required · JPG, PNG or WebP, max 5 MB)</small></span><label className="menu-file-pick"><Upload size={17}/>{form.image ? 'Change image from files' : 'Choose image from files'}<input type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" onChange={onImage}/></label>{form.image && <div className="menu-file-preview"><img src={form.image} alt="Selected product image preview"/><span>{form.imageName || 'Selected image'}</span><button type="button" onClick={() => setForm({ ...form, image: '', imageName: '' })}>Remove</button></div>}</div><label>Customization pricing (JSON)<textarea rows="8" spellCheck="false" value={form.customizationJson || "{}"} onChange={(e) => setForm({ ...form, customizationJson: e.target.value })}/><small>{"Set sizes, crusts and extraToppings as { Option: extraPrice } entries."}</small></label><div className="menu-form-options"><label><input type="radio" checked={!!form.veg} onChange={() => setForm({ ...form, veg: true, category: 'Veg Pizza' })}/>Veg</label><label><input type="radio" checked={!form.veg} onChange={() => setForm({ ...form, veg: false, category: 'Non-Veg Pizza' })}/>Non-veg</label><label><input type="checkbox" checked={form.available !== false} onChange={(e) => setForm({ ...form, available: e.target.checked })}/>Available</label><label><input type="checkbox" checked={!!form.featured} onChange={(e) => setForm({ ...form, featured: e.target.checked })}/>Featured</label></div><footer><button type="button" onClick={() => setModal(null)}>Cancel</button><button className="menu-primary-button" type="submit"><Check size={16}/>Save item</button></footer></form></>}
      {modal.type === 'deleteProduct' && <><header><div><h2 id="menu-modal-title">Delete menu item?</h2><p>This item will be removed from the restaurant menu.</p></div><button onClick={() => setModal(null)} aria-label="Close"><X size={19}/></button></header><footer><button onClick={() => setModal(null)}>Cancel</button><button className="menu-danger-button" onClick={() => removeProduct(modal.id)}>Delete item</button></footer></>}
      {modal.type === 'deleteSelected' && <><header><div><h2 id="menu-modal-title">Delete {selected.length} items?</h2><p>This permanently removes the selected menu products.</p></div><button onClick={() => setModal(null)} aria-label="Close"><X size={19}/></button></header><footer><button onClick={() => setModal(null)}>Cancel</button><button className="menu-danger-button" onClick={removeSelectedProducts}>Delete selected</button></footer></>}
      {modal.type === 'bulk' && <><header><div><h2 id="menu-modal-title">Import or export menu</h2><p>Move menu data with a CSV file.</p></div><button onClick={() => setModal(null)} aria-label="Close"><X size={19}/></button></header><div className="menu-import-export"><button onClick={() => { setModal(null); importRef.current?.click() }}><Upload size={18}/><span><b>Import CSV</b><small>Validate and add product rows</small></span></button><button onClick={() => { exportCsv(); setModal(null) }}><Download size={18}/><span><b>Export CSV</b><small>Download all menu items</small></span></button></div></>}
      {modal.type === 'bulkActions' && <><header><div><h2 id="menu-modal-title">Bulk actions</h2><p>Select items in the grid, then choose an action.</p></div><button onClick={() => setModal(null)} aria-label="Close"><X size={19}/></button></header><div className="menu-import-export"><button onClick={() => { setSelected(visible.map((p) => p.id)); setModal(null) }}><Check size={18}/><span><b>Select visible</b><small>Select all currently filtered items</small></span></button><button onClick={() => { setSelected([]); setModal(null) }}><X size={18}/><span><b>Clear selection</b><small>Unselect every menu item</small></span></button></div></>}
    </section></div>}
  </div>
}
