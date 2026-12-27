import { useEffect, useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CalendarDays, Check, CheckCircle2, ChevronDown, CreditCard, Download, Ellipsis, Eye, Filter, RefreshCw, Search, Wallet, X, XCircle } from 'lucide-react'
import './PaymentManagementPage.css'
import { apiRequest } from './lib/api.js'

const money = (value) => `₹${Number(value).toLocaleString('en-IN')}`

export default function PaymentManagementPage() {
  const [payments, setPayments] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [tab, setTab] = useState('All Payments')
  const [query, setQuery] = useState('')
  const [range, setRange] = useState('Today')
  const [chartReady, setChartReady] = useState(false)
  const [detailsOpen, setDetailsOpen] = useState(true)
  const [filterOpen, setFilterOpen] = useState(false)
  const [notice, setNotice] = useState('')
  useEffect(() => {
    let active = true
    const loadPayments = () => apiRequest('/admin/payments').then(({ payments: rows }) => {
      if (active) setPayments(rows)
    }).catch((error) => { if (active) setNotice(error.message || 'Could not load payments from the database.') })
    loadPayments()
    const refreshTimer = window.setInterval(loadPayments, 15000)
    return () => { active = false; window.clearInterval(refreshTimer) }
  }, [])
  useEffect(() => {
    const frame = requestAnimationFrame(() => setChartReady(true))
    return () => cancelAnimationFrame(frame)
  }, [])
  const filtered = useMemo(() => payments.filter((p) => {
    const matchesTab = tab === 'All Payments' || (tab === 'Failed' ? p.status === 'Failed' : tab === 'Refunds' ? p.status === 'Refunded' : p.method === tab)
    return matchesTab && `${p.id} ${p.name} ${p.phone} ${p.method} ${p.status}`.toLowerCase().includes(query.toLowerCase())
  }), [payments, tab, query])
  const selected = payments.find((p) => p.id === selectedId) || payments[0]
  const totalRevenue = payments.filter((p) => p.status === 'Success').reduce((sum, p) => sum + Number(p.amount || 0), 0)
  const successfulCount = payments.filter((p) => p.status === 'Success').length
  const failedCount = payments.filter((p) => p.status === 'Failed').length
  const refundCount = payments.filter((p) => p.status === 'Refunded').length
  const methodData = useMemo(() => {
    const palette = ['#ff6900', '#18b879', '#3585f5', '#a020ff', '#8a95a8']
    const totals = new Map()
    payments.forEach((payment) => { const row = totals.get(payment.method) || { name: payment.method, value: 0, amount: 0 }; row.value += 1; if (payment.status === 'Success') row.amount += Number(payment.amount || 0); totals.set(payment.method, row) })
    const count = payments.length || 1
    return [...totals.values()].map((row, index) => ({ ...row, value: Math.round(row.value / count * 100), color: palette[index % palette.length] }))
  }, [payments])
  const revenue = useMemo(() => {
    const slots = Array.from({ length: 8 }, (_, i) => ({ time: `${String(i * 3).padStart(2, '0')}:00`, amount: 0 }))
    payments.filter((p) => p.status === 'Success').forEach((payment) => { const hour = new Date(payment.createdAt).getHours(); const slot = slots[Math.min(7, Math.floor(hour / 3))]; if (slot) slot.amount += Number(payment.amount || 0) })
    return slots
  }, [payments])
  const flash = (message) => { setNotice(message); window.setTimeout(() => setNotice(''), 2400) }
  const exportReport = () => {
    const csv = ['Order ID,Customer,Amount,Method,Status,Time', ...filtered.map((p) => [p.id,p.name,p.amount,p.method,p.status,p.time].join(','))].join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a'); link.href = url; link.download = 'payment-report.csv'; link.click(); URL.revokeObjectURL(url)
  }
  return <main className="payments-page">
    <header className="payments-heading"><div><h1>Payment Management</h1><p>Track payments, review transactions and manage refunds.</p></div><div className="payments-heading-actions"><button className="payments-export" onClick={exportReport}><Download size={16}/>Download Report</button><button className="payments-date"><CalendarDays size={17}/>27 Oct 2026 <span>–</span> 27 Oct 2026<ChevronDown size={15}/></button></div></header>
    <section className="payments-stats"><article className="payments-stat"><span className="payments-stat-icon orange"><Wallet size={25}/></span><div><strong>{money(totalRevenue)}</strong><span>Total Revenue</span><small>From saved payments</small></div></article><article className="payments-stat"><span className="payments-stat-icon green"><CheckCircle2 size={25}/></span><div><strong>{successfulCount}</strong><span>Successful Payments</span><small>From saved payments</small></div></article><article className="payments-stat"><span className="payments-stat-icon red"><XCircle size={25}/></span><div><strong>{failedCount}</strong><span>Failed Payments</span><small>From saved payments</small></div></article><article className="payments-stat"><span className="payments-stat-icon purple"><RefreshCw size={24}/></span><div><strong>{refundCount}</strong><span>Refunds</span><small>From saved payments</small></div></article></section>
    <section className="payments-insights"><article className="payment-chart-card"><div className="payment-card-heading"><h2>Payment Overview</h2><label className="payment-range"><select value={range} onChange={(e)=>setRange(e.target.value)} aria-label="Payment chart range"><option>Today</option><option>This week</option><option>This month</option></select><ChevronDown size={15}/></label></div><div className="payment-bar-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={revenue} margin={{top:10,right:6,left:-18,bottom:0}}><CartesianGrid stroke="#e9edf4" strokeDasharray="4 4" vertical={false}/><XAxis dataKey="time" tick={{fontSize:11,fill:'#71809a'}} axisLine={false} tickLine={false}/><YAxis tickFormatter={(v)=>`${v/1000}k`} domain={[0,8000]} ticks={[0,2000,4000,6000,8000]} tick={{fontSize:11,fill:'#71809a'}} axisLine={false} tickLine={false}/><Tooltip formatter={(v)=>[money(v),'Revenue']} contentStyle={{borderRadius:10,border:'1px solid #e7ebf2'}}/><Bar dataKey="amount" fill="#ff8b32" radius={[4,4,0,0]} maxBarSize={22} isAnimationActive={chartReady} animationBegin={100} animationDuration={1500} animationEasing="ease-out"/></BarChart></ResponsiveContainer></div></article>
      <article className="payment-method-card"><h2>Payment Methods</h2><div className="payment-method-content"><div className="payment-donut"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={methodData} dataKey="value" nameKey="name" innerRadius="68%" outerRadius="92%" paddingAngle={3} stroke="none" isAnimationActive={chartReady} animationBegin={180} animationDuration={1400} animationEasing="ease-out">{methodData.map((m)=><Cell key={m.name} fill={m.color}/>)}</Pie><Tooltip formatter={(v,name)=>[`${v}%`,name]}/></PieChart></ResponsiveContainer><div className="payment-donut-label"><strong>{money(totalRevenue)}</strong><span>Total</span></div></div><div className="payment-method-list">{methodData.map((m)=><div key={m.name}><i style={{background:m.color}}/><span>{m.name}</span><small>{m.value}%</small><b>{money(m.amount)}</b></div>)}</div></div></article></section>
    <div className="payment-toolbar"><div className="payment-tabs">{[['All Payments',payments.length],['UPI',payments.filter((p)=>p.method==='UPI').length],['Cash',payments.filter((p)=>p.method==='Cash').length],['Card',payments.filter((p)=>p.method==='Card').length],['Wallet',payments.filter((p)=>p.method==='Wallet').length],['Failed',failedCount],['Refunds',refundCount]].map(([name,count])=><button key={name} className={tab===name?'active':''} onClick={()=>setTab(name)}>{name}<b>{count}</b></button>)}</div><div className="payment-search-tools"><label className="payment-search"><Search size={16}/><input value={query} onChange={(e)=>setQuery(e.target.value)} placeholder="Search order ID or customer…"/></label><div className="payment-filter-wrap"><button className={filterOpen?'filter-active':''} onClick={()=>setFilterOpen((v)=>!v)}><Filter size={16}/>Filter</button>{filterOpen&&<div className="payment-filter-menu"><strong>Payment status</strong>{['All Payments','UPI','Cash','Card','Wallet','Failed','Refunds'].map((item)=><button key={item} onClick={()=>{setTab(item);setFilterOpen(false)}}>{item}{tab===item&&<Check size={14}/>}</button>)}</div>}</div></div></div>
    <section className={`payment-transactions ${detailsOpen?'with-detail':''}`}><div className="payment-table-wrap"><table className="payment-table"><thead><tr><th><input type="checkbox" aria-label="Select all payments"/></th><th>#</th><th>Order ID</th><th>Customer</th><th>Amount</th><th>Payment Method</th><th>Status</th><th>Date &amp; Time</th><th>Actions</th></tr></thead><tbody>{filtered.map((p,index)=><tr key={p.id} className={selectedId===p.id?'chosen':''} onClick={()=>{setSelectedId(p.id);setDetailsOpen(true)}}><td><input type="checkbox" aria-label={`Select payment ${p.id}`} onClick={(e)=>e.stopPropagation()}/></td><td>{index+1}</td><td><a>{p.id}</a></td><td><span className="payment-customer"><i>{p.name.split(' ').map((part)=>part[0]).join('')}</i><span><b>{p.name}</b><small>{p.phone}</small></span></span></td><td><b>{money(p.amount)}</b></td><td><span className="payment-method-tag"><CreditCard size={15}/>{p.method}</span></td><td><span className={`payment-status ${p.status.toLowerCase()}`}>{p.status}</span></td><td><span className="payment-time">{new Date(p.createdAt).toLocaleDateString()}<small>{p.time}</small></span></td><td><button className="payment-view" onClick={(e)=>{e.stopPropagation();setSelectedId(p.id);setDetailsOpen(true)}}><Eye size={14}/>View</button><button className="payment-more" aria-label={`More actions for ${p.id}`} onClick={(e)=>{e.stopPropagation();flash(`More actions for ${p.id}`)}}><Ellipsis size={17}/></button></td></tr>)}{!filtered.length&&<tr><td colSpan="9" className="payment-empty">No saved payments match this search.</td></tr>}</tbody></table></div>
    {detailsOpen&&selected&&<aside className="payment-detail"><div className="payment-detail-head"><div><h2>Payment Details</h2><span className={`payment-status ${selected.status.toLowerCase()}`}>{selected.status}</span></div><button aria-label="Close payment details" onClick={()=>setDetailsOpen(false)}><X size={17}/></button></div><div className="payment-detail-order"><div><small>Order ID</small><strong>{selected.id}</strong></div><span>{new Date(selected.createdAt).toLocaleString()}</span></div><div className="payment-detail-customer"><i>{selected.name.split(' ').map((part)=>part[0]).join('')}</i><div><b>{selected.name}</b><small>{selected.phone}</small></div><strong>{money(selected.amount)}<small>Order total</small></strong></div><div className="payment-detail-method"><small>Payment Method</small><strong><CreditCard size={17}/>{selected.method}</strong><small>Reference ID</small><b>{selected.ref}</b><small>Transaction status</small><span className={`payment-status ${selected.status.toLowerCase()}`}>{selected.status}</span></div><div className="payment-detail-items"><small>Items</small><p>{selected.items}</p></div><div className="payment-detail-actions"><button onClick={()=>flash(`Receipt for ${selected.id} downloaded`)}><Download size={15}/>Download Receipt</button><button onClick={()=>flash(`Receipt sent to ${selected.phone}`)}>Send Receipt</button></div></aside>}</section>
    {notice&&<div className="payment-toast" role="status">{notice}</div>}
  </main>
}
