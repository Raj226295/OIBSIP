import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Banknote, CalendarDays, CreditCard, Download, ShoppingBag, Smartphone, Star, Users, Wallet } from 'lucide-react'
import './ReportsAnalyticsPage.css'

const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN')}`
const getPaymentName = (method) => ({ upi: 'UPI', pay_at_counter: 'Cash', payment_later: 'Cash' })[method] || 'Other'
const colors = ['#10b981', '#ff6900', '#3182f6', '#9333ea', '#f43f5e', '#8290a5']

export default function ReportsAnalyticsPage({ orders = [] }) {
  const [period, setPeriod] = useState('Today')
  const [tab, setTab] = useState('Overview')
  const [showAll, setShowAll] = useState(false)
  const filteredOrders = useMemo(() => {
    const days = period === 'Today' ? 1 : period === 'Last 7 Days' ? 7 : 30
    const start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - days + 1)
    return orders.filter((order) => order.createdAt && new Date(order.createdAt) >= start)
  }, [orders, period])
  const revenue = filteredOrders.filter((order) => order.orderStatus !== 'cancelled').reduce((sum, order) => sum + Number(order.total || order.price || 0), 0)
  const customers = new Set(filteredOrders.map((order) => String(order.phone || order.customerName || order.place || '').trim().toLowerCase()).filter(Boolean)).size
  const salesData = useMemo(() => {
    const slots = period === 'Today' ? Array.from({ length: 8 }, (_, index) => ({ start: index * 3 + 6, label: `${index * 3 + 6}:00` })) : Array.from({ length: period === 'Last 7 Days' ? 7 : 6 }, (_, index) => ({ start: index, label: period === 'Last 7 Days' ? new Date(Date.now() - (6 - index) * 86400000).toLocaleDateString(undefined, { weekday: 'short' }) : `Week ${index + 1}` }))
    return slots.map((slot, index) => {
      const group = period === 'Today' ? filteredOrders.filter((order) => new Date(order.createdAt).getHours() >= slot.start && new Date(order.createdAt).getHours() < slot.start + 3) : filteredOrders.filter((order) => { const date = new Date(order.createdAt); const age = Math.floor((Date.now() - date.getTime()) / 86400000); return period === 'Last 7 Days' ? age === 6 - index : age >= (5 - index) * 5 && age < (6 - index) * 5 })
      return { time: slot.label, revenue: group.filter((order) => order.orderStatus !== 'cancelled').reduce((sum, order) => sum + Number(order.total || order.price || 0), 0), orders: group.length, customers: new Set(group.map((order) => order.phone || order.customerName || order.place).filter(Boolean)).size }
    })
  }, [filteredOrders, period])
  const statuses = useMemo(() => {
    const counts = new Map()
    for (const order of filteredOrders) { const name = order.status || 'Placed'; counts.set(name, (counts.get(name) || 0) + 1) }
    return [...counts.entries()].map(([name, value], index) => ({ name, value, color: colors[index % colors.length] }))
  }, [filteredOrders])
  const paymentMethods = useMemo(() => {
    const totals = new Map()
    for (const order of filteredOrders) { const name = getPaymentName(order.paymentMethod); const current = totals.get(name) || { name, value: 0, amount: 0 }; current.value += 1; current.amount += Number(order.total || 0); totals.set(name, current) }
    const rows = [...totals.values()]
    const count = rows.reduce((sum, row) => sum + row.value, 0) || 1
    return rows.map((row, index) => ({ ...row, value: Math.round(row.value / count * 100), color: colors[index % colors.length] }))
  }, [filteredOrders])
  const popularItems = useMemo(() => {
    const totals = new Map()
    for (const order of filteredOrders) for (const item of order.lineItems || []) { const current = totals.get(item.name) || { name: item.name, count: 0, amount: 0, image: item.image }; current.count += Number(item.quantity || 0); current.amount += Number(item.quantity || 0) * Number(item.price || 0); totals.set(item.name, current) }
    return [...totals.values()].sort((a, b) => b.count - a.count).slice(0, 5)
  }, [filteredOrders])
  const transactions = filteredOrders.toSorted((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).map((order) => ({ id: order.orderId || order.id, name: order.customerName || (order.type === 'Dine-in' ? order.place : 'Delivery customer') || 'Customer', amount: order.total || order.price || 0, payment: getPaymentName(order.paymentMethod), status: order.paymentStatus === 'paid' ? 'Success' : order.paymentStatus === 'failed' ? 'Failed' : order.paymentStatus === 'refunded' ? 'Refunded' : 'Pending', time: new Date(order.createdAt).toLocaleString() }))
  const visibleTransactions = showAll ? transactions : transactions.slice(0, 6)
  const exportCsv = () => {
    const rows = [['Order ID', 'Customer', 'Amount', 'Payment method', 'Payment status', 'Created at'], ...transactions.map((row) => [row.id, row.name, row.amount, row.payment, row.status, row.time])]
    const csv = rows.map((row) => row.map((value) => `"${String(value ?? '').replaceAll('"', '""')}"`).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); const link = document.createElement('a'); link.href = url; link.download = 'tasty-bites-report.csv'; link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const cards = [[Wallet, money(revenue), 'Total Revenue', 'From saved orders', 'orange'], [ShoppingBag, filteredOrders.length, 'Total Orders', 'From saved orders', 'blue'], [Users, customers, 'Customers', 'Unique order contacts', 'green'], [Star, filteredOrders.length ? money(Math.round(revenue / filteredOrders.length)) : '₹0', 'Average Order', 'Per saved order', 'pink']]
  return <div className="reports-page">
    <header className="reports-heading"><div><h1>Reports &amp; Analytics</h1><p>Live totals calculated from MongoDB orders.</p></div><div className="reports-actions"><button className="reports-export" onClick={exportCsv} disabled={!transactions.length}><Download size={16}/>Export report</button><label className="reports-date"><CalendarDays size={17}/><span>{period}</span><select value={period} onChange={(event) => setPeriod(event.target.value)} aria-label="Report date range"><option>Today</option><option>Last 7 Days</option><option>Last 30 Days</option></select></label></div></header>
    <section className="reports-stats" aria-label="Business summary">{cards.map(([Icon, value, title, detail, tone]) => <article className="report-stat" key={title}><span className={`report-stat-icon ${tone}`}><Icon size={24}/></span><div><strong>{value}</strong><span>{title}</span><small>{detail}</small></div></article>)}</section>
    <div className="reports-toolbar"><div className="reports-tabs" role="tablist" aria-label="Report category">{['Overview', 'Sales', 'Orders', 'Customers', 'Popular Items', 'Payment Methods'].map((name) => <button role="tab" aria-selected={tab === name} className={tab === name ? 'active' : ''} key={name} onClick={() => setTab(name)}>{name}</button>)}</div></div>
    <section className="reports-chart-grid"><article className="report-panel report-wide"><div className="report-panel-heading"><h2>Sales Overview</h2><span>{money(revenue)}</span></div><div className="report-chart"><ResponsiveContainer width="100%" height="100%"><LineChart data={salesData}><CartesianGrid stroke="#e9edf4" vertical={false}/><XAxis dataKey="time" tick={{ fontSize: 10 }}/><YAxis tick={{ fontSize: 10 }}/><Tooltip formatter={(value, name) => [name === 'revenue' ? money(value) : value, name]}/><Line type="monotone" dataKey="revenue" name="Revenue" stroke="#ff6900" strokeWidth={2.5}/></LineChart></ResponsiveContainer></div></article>
      <article className="report-panel report-status"><div className="report-panel-heading"><h2>Order Status</h2><span>{filteredOrders.length} orders</span></div>{statuses.length ? <div className="report-donut-layout"><div className="report-donut"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={statuses} dataKey="value" innerRadius="66%" outerRadius="91%" paddingAngle={2} stroke="none">{statuses.map((entry) => <Cell key={entry.name} fill={entry.color}/>)}</Pie><Tooltip/></PieChart></ResponsiveContainer><div><strong>{filteredOrders.length}</strong><span>Orders</span></div></div><ul>{statuses.map((entry) => <li key={entry.name}><i style={{ background: entry.color }}/><span>{entry.name}</span><small>{entry.value}</small></li>)}</ul></div> : <p className="report-empty">No orders in this date range.</p>}</article>
    </section>
    <section className="reports-middle-grid"><article className="report-panel report-ranking"><div className="report-panel-heading"><h2>Top Selling Items</h2></div>{popularItems.map((item, index) => <div className="report-rank-row" key={item.name}><b className={`report-rank rank-${index + 1}`}>{index + 1}</b><img src={String(item.image || '').startsWith('http') ? item.image : `https://images.unsplash.com/${item.image}?auto=format&fit=crop&w=100&q=80`} alt={item.name}/><div><strong>{item.name}</strong><small>{item.count} sold</small></div><b className="rank-amount">{money(item.amount)}</b></div>)}{!popularItems.length && <p className="report-empty">Item sales appear after orders are placed.</p>}</article>
      <article className="report-panel report-payment"><div className="report-panel-heading"><h2>Revenue by Payment Method</h2></div>{paymentMethods.length ? <div className="payment-chart-layout"><div className="payment-donut"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={paymentMethods} dataKey="value" innerRadius="66%" outerRadius="91%" paddingAngle={2} stroke="none">{paymentMethods.map((entry) => <Cell key={entry.name} fill={entry.color}/>)}</Pie><Tooltip/></PieChart></ResponsiveContainer><div><strong>{money(revenue)}</strong><span>Total</span></div></div><ul>{paymentMethods.map((entry) => <li key={entry.name}><i style={{ background: entry.color }}/><span>{entry.name}</span><small>{entry.value}%</small><b>{money(entry.amount)}</b></li>)}</ul></div> : <p className="report-empty">Payment totals appear after orders are placed.</p>}</article></section>
    <section className="reports-bottom-grid"><article className="report-panel report-transactions"><div className="report-panel-heading"><h2>Recent Transactions</h2><button className="report-view-all" onClick={() => setShowAll((value) => !value)} disabled={!transactions.length}>{showAll ? 'Show less' : 'View all'}</button></div><div className="transaction-scroll"><table><thead><tr><th>#</th><th>Order ID</th><th>Customer</th><th>Amount</th><th>Payment</th><th>Status</th><th>Date &amp; Time</th></tr></thead><tbody>{visibleTransactions.map((row, index) => { const PaymentIcon = row.payment === 'UPI' ? Smartphone : row.payment === 'Cash' ? Banknote : row.payment === 'Card' ? CreditCard : Wallet; return <tr key={row.id}><td>{index + 1}</td><td className="transaction-id">{row.id}</td><td>{row.name}</td><td>{money(row.amount)}</td><td><PaymentIcon size={14}/> {row.payment}</td><td>{row.status}</td><td><small>{row.time}</small></td></tr> })}{!visibleTransactions.length && <tr><td colSpan="7" className="report-empty">No transactions in this date range.</td></tr>}</tbody></table></div></article></section>
  </div>
}
