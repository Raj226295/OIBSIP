import { useCallback, useEffect, useState } from 'react'
import { Check, ConciergeBell, RefreshCw } from 'lucide-react'
import { apiRequest } from './lib/api.js'
import './WaiterRequestsPage.css'

const label = (status) => ({ pending: 'Waiting', acknowledged: 'Acknowledged', completed: 'Completed', cancelled: 'Cancelled' })[status] || status

export default function WaiterRequestsPage() {
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const refresh = useCallback(async () => {
    setError('')
    try { const result = await apiRequest('/admin/waiter-requests'); setRequests(result.requests || []) }
    catch (reason) { setError(reason.message || 'Could not load waiter requests.') }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { refresh() }, [refresh])
  const update = async (request, status) => {
    try {
      const result = await apiRequest(`/admin/waiter-requests/${request.id}`, { method: 'PATCH', body: JSON.stringify({ status }) })
      setRequests((rows) => rows.map((row) => row.id === request.id ? result.request : row))
    } catch (reason) { setError(reason.message || 'Could not update waiter request.') }
  }
  return <main className="waiter-admin-page">
    <header><div><h1>Waiter Requests</h1><p>Customer requests saved in MongoDB from table QR menus.</p></div><button onClick={refresh}><RefreshCw size={16}/>Refresh</button></header>
    {error && <p className="waiter-admin-error" role="alert">{error}</p>}
    <section className="waiter-admin-list">{requests.map((request) => <article key={request.id}>
      <span className={`waiter-admin-icon ${request.status}`}><ConciergeBell size={20}/></span>
      <div className="waiter-admin-copy"><strong>Table {request.tableNumber}</strong><small>{new Date(request.createdAt).toLocaleString()}</small></div>
      <span className={`waiter-admin-status ${request.status}`}>{label(request.status)}</span>
      {request.status === 'pending' && <button className="waiter-admin-action" onClick={() => update(request, 'acknowledged')}><Check size={15}/>Acknowledge</button>}
      {request.status === 'acknowledged' && <button className="waiter-admin-action" onClick={() => update(request, 'completed')}><Check size={15}/>Complete</button>}
    </article>)}
    {!loading && !requests.length && !error && <p className="waiter-admin-empty">No waiter requests have been saved yet.</p>}
    {loading && <p className="waiter-admin-empty">Loading waiter requests…</p>}
    </section>
  </main>
}
