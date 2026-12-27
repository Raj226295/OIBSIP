import { useEffect, useState } from 'react'
import { Check, Layers3, Pizza, Search, SlidersHorizontal } from 'lucide-react'
import './CategoriesManagementPage.css'
import { migratePizzaProducts, pizzaCategories } from './menuData.js'
import { fetchProducts } from './lib/api.js'

export default function CategoriesManagementPage() {
  const [query, setQuery] = useState('')
  const [products, setProducts] = useState(() => {
    try { return migratePizzaProducts(JSON.parse(localStorage.getItem('tastybites-menu-products') || 'null')) }
    catch { return migratePizzaProducts(null) }
  })
  const categories = pizzaCategories
  useEffect(() => {
    localStorage.setItem('tastybites-menu-products', JSON.stringify(products))
    localStorage.setItem('tastybites-menu-categories', JSON.stringify(categories))
    window.dispatchEvent(new Event('tastybites-menu-updated'))
  }, [products, categories])
  useEffect(() => { let active = true; fetchProducts(true).then(({ products: rows }) => { if (active) setProducts(rows) }).catch(() => {}); return () => { active = false } }, [])
  const counts = products.reduce((all, item) => ({ ...all, [item.category]: (all[item.category] || 0) + 1 }), {})
  const shown = categories.filter((item) => item.name.toLowerCase().includes(query.trim().toLowerCase()))
  return <main className="categories-page">
    <header className="categories-page-heading"><div><h1>Pizza Categories</h1><p>Two fixed menu categories. Manage individual pizzas from Menu Management.</p></div></header>
    <section className="categories-stats"><article><span className="orange"><Layers3/></span><div><b>2</b><small>Total Categories</small></div></article><article><span className="green"><Check/></span><div><b>2</b><small>Active Categories</small></div></article><article><span className="purple"><SlidersHorizontal/></span><div><b>{products.length}</b><small>Total Pizza Products</small></div></article></section>
    <section className="categories-list-panel"><div className="categories-list-heading"><h2>Category List</h2><label className="categories-search"><Search size={16}/><input placeholder="Search categories..." value={query} onChange={(event) => setQuery(event.target.value)}/></label></div>
      <div className="categories-table-scroll"><table className="categories-table"><thead><tr><th>#</th><th>Icon</th><th>Category Name</th><th>Products</th><th>Status</th></tr></thead><tbody>{shown.map((item, index) => <tr key={item.name}><td>{index + 1}</td><td><span className="category-thumb icon"><Pizza size={23}/></span></td><td><b>{item.name}</b><small>{item.description}</small></td><td>{counts[item.name] || 0} products</td><td><span className="category-status">Active</span></td></tr>)}{!shown.length && <tr><td className="categories-empty" colSpan="5">No categories match your search.</td></tr>}</tbody></table></div>
    </section>
  </main>
}
