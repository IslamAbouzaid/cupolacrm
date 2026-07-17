import React, { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { useAuth, api } from '../context/AuthContext'
import { Search, Plus, Filter, ChevronLeft, ChevronRight } from 'lucide-react'

const STATUS_COLORS = { New:'bg-blue-100 text-blue-700', 'In Progress':'bg-navy-100 text-navy-700', 'Follow Up':'bg-amber-100 text-amber-700', Converted:'bg-emerald-100 text-emerald-700', 'Not Interested':'bg-slate-100 text-slate-600', 'No Answer':'bg-red-100 text-red-700', 'Wrong Number':'bg-red-100 text-red-600', 'Callback Requested':'bg-purple-100 text-purple-700' }

export default function Tickets() {
  const { user } = useAuth()
  const isAdmin = ['Admin','TeamLeader'].includes(user?.role)
  const [tickets, setTickets] = useState([])
  const [total, setTotal] = useState(0)
  const [pages, setPages] = useState(1)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [channels, setChannels] = useState([])
  const [statuses, setStatuses] = useState([])
  const [agents, setAgents] = useState([])
  const [filters, setFilters] = useState({ search:'', channel:'', status:'', agent:'', from:'', to:'' })
  const [showFilters, setShowFilters] = useState(false)

  useEffect(() => {
    api('/channels').then(setChannels).catch(()=>{})
    api('/statuses').then(setStatuses).catch(()=>{})
    if (isAdmin) api('/users').then(u => setAgents(u.filter(x=>x.is_active))).catch(()=>{})
  }, [])

  const load = useCallback(async (p=1) => {
    setLoading(true)
    try {
      const q = new URLSearchParams({ page:p, limit:50, ...Object.fromEntries(Object.entries(filters).filter(([,v])=>v)) })
      const data = await api(`/tickets?${q}`)
      setTickets(data.tickets); setTotal(data.total); setPages(data.pages); setPage(p)
    } catch(e) { console.error(e) }
    setLoading(false)
  }, [filters])

  useEffect(() => { load(1) }, [load])

  const fmtDate = s => s ? new Date(s).toLocaleDateString('en-AE',{day:'2-digit',month:'short',year:'numeric'}) : '—'

  return (
    <div className="p-6 fade-in">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Tickets</h1>
          <p className="text-sm text-slate-500 mt-0.5">{total} total records</p>
        </div>
        <div className="flex gap-2">
          <button onClick={()=>setShowFilters(s=>!s)} className={`btn-secondary flex items-center gap-2 ${showFilters?'bg-slate-100':''}`}>
            <Filter size={14}/> Filters
          </button>
          <Link to="/tickets/new" className="btn-primary flex items-center gap-2"><Plus size={14}/> New Ticket</Link>
        </div>
      </div>

      {/* Search bar */}
      <div className="relative mb-4">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/>
        <input className="input pl-9" placeholder="Search by mobile, name, ticket ID, email…"
          value={filters.search} onChange={e => setFilters(f=>({...f,search:e.target.value}))}/>
      </div>

      {/* Filters panel */}
      {showFilters && (
        <div className="card p-4 mb-4 grid grid-cols-2 md:grid-cols-5 gap-3">
          <select className="input" value={filters.channel} onChange={e=>setFilters(f=>({...f,channel:e.target.value}))}>
            <option value="">All channels</option>
            {channels.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select className="input" value={filters.status} onChange={e=>setFilters(f=>({...f,status:e.target.value}))}>
            <option value="">All statuses</option>
            {statuses.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          {isAdmin && (
            <select className="input" value={filters.agent} onChange={e=>setFilters(f=>({...f,agent:e.target.value}))}>
              <option value="">All agents</option>
              {agents.map(a=><option key={a.id} value={a.id}>{a.full_name}</option>)}
            </select>
          )}
          <input type="date" className="input" value={filters.from} onChange={e=>setFilters(f=>({...f,from:e.target.value}))} placeholder="From date"/>
          <input type="date" className="input" value={filters.to} onChange={e=>setFilters(f=>({...f,to:e.target.value}))} placeholder="To date"/>
          <button className="btn-secondary col-span-2 md:col-span-1" onClick={()=>setFilters({search:'',channel:'',status:'',agent:'',from:'',to:''})}>Clear</button>
        </div>
      )}

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="th">Ticket ID</th>
                <th className="th">Customer</th>
                <th className="th">Mobile</th>
                <th className="th">Channel</th>
                {isAdmin && <th className="th">Agent</th>}
                <th className="th">Status</th>
                <th className="th">Date</th>
                <th className="th">Connected</th>
                <th className="th">Converted</th>
                <th className="th"></th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                [...Array(8)].map((_,i)=>(
                  <tr key={i} className="border-b border-slate-100">
                    {[...Array(isAdmin?10:9)].map((_,j)=><td key={j} className="td"><div className="h-4 bg-slate-100 rounded animate-pulse"/></td>)}
                  </tr>
                ))
              ) : tickets.length === 0 ? (
                <tr><td colSpan={isAdmin?10:9} className="td text-center py-12 text-slate-400">No tickets found. <Link to="/tickets/new" className="text-navy-600 hover:underline">Create one →</Link></td></tr>
              ) : tickets.map(t => (
                <tr key={t.id} className="table-row">
                  <td className="td font-mono text-xs text-navy-600 font-medium">{t.ticket_id}</td>
                  <td className="td">{t.customer_name||<span className="text-slate-300">—</span>}</td>
                  <td className="td font-mono text-xs">{t.mobile}</td>
                  <td className="td"><span className="badge bg-slate-100 text-slate-600">{t.channel_name||'—'}</span></td>
                  {isAdmin && <td className="td text-xs text-slate-600">{t.agent_name||'—'}</td>}
                  <td className="td"><span className={`badge ${STATUS_COLORS[t.status_name]||'bg-slate-100 text-slate-600'}`}>{t.status_name||'—'}</span></td>
                  <td className="td text-xs text-slate-500">{fmtDate(t.call_date)}</td>
                  <td className="td"><span className={`w-2 h-2 inline-block rounded-full ${t.is_connected?'bg-emerald-500':'bg-red-400'}`}/></td>
                  <td className="td"><span className={`w-2 h-2 inline-block rounded-full ${t.is_converted?'bg-emerald-500':'bg-slate-300'}`}/></td>
                  <td className="td"><Link to={`/tickets/${t.id}`} className="text-navy-600 hover:underline text-xs whitespace-nowrap">Open →</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {/* Pagination */}
        {pages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100">
            <span className="text-xs text-slate-500">Page {page} of {pages} · {total} records</span>
            <div className="flex gap-1">
              <button onClick={()=>load(page-1)} disabled={page<=1} className="btn-secondary p-1.5 disabled:opacity-30"><ChevronLeft size={14}/></button>
              <button onClick={()=>load(page+1)} disabled={page>=pages} className="btn-secondary p-1.5 disabled:opacity-30"><ChevronRight size={14}/></button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
