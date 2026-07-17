import React, { useState, useEffect } from 'react'
import { api } from '../context/AuthContext'
import { Shield } from 'lucide-react'

const ACTION_COLORS = { LOGIN:'bg-emerald-100 text-emerald-700', LOGOUT:'bg-slate-100 text-slate-500', CREATE_TICKET:'bg-blue-100 text-blue-700', UPDATE_TICKET:'bg-amber-100 text-amber-700', CREATE_USER:'bg-purple-100 text-purple-700', UPDATE_USER:'bg-purple-100 text-purple-600', DEACTIVATE_USER:'bg-red-100 text-red-600', PASSWORD_RESET:'bg-orange-100 text-orange-700', DUPLICATE_BLOCKED:'bg-red-100 text-red-700', DUPLICATE_OVERRIDE:'bg-amber-100 text-amber-800', SETTINGS_CHANGE:'bg-indigo-100 text-indigo-700', LOGIN_FAIL:'bg-red-100 text-red-700' }

export default function AuditLog() {
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  useEffect(() => {
    api('/reports/audit-log').then(d => { setLogs(d); setLoading(false) }).catch(()=>setLoading(false))
  }, [])

  const fmtDate = s => s ? new Date(s).toLocaleString('en-AE',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'}) : '—'
  const filtered = logs.filter(l => !search || l.full_name?.toLowerCase().includes(search.toLowerCase()) || l.action_type?.toLowerCase().includes(search.toLowerCase()) || l.detail?.toLowerCase().includes(search.toLowerCase()))

  return (
    <div className="p-6 fade-in">
      <div className="flex items-center gap-3 mb-6">
        <Shield size={20} className="text-navy-700"/>
        <div>
          <h1 className="text-xl font-bold text-slate-800">Audit Log</h1>
          <p className="text-sm text-slate-500 mt-0.5">Full activity trail · Last 500 events</p>
        </div>
      </div>

      <div className="mb-4">
        <input className="input max-w-sm" placeholder="Search by user, action or detail…" value={search} onChange={e=>setSearch(e.target.value)}/>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto max-h-[70vh]">
          <table className="w-full">
            <thead className="bg-slate-50 border-b border-slate-200 sticky top-0">
              <tr><th className="th">Time</th><th className="th">User</th><th className="th">Role</th><th className="th">Action</th><th className="th">Detail</th></tr>
            </thead>
            <tbody>
              {loading ? [...Array(10)].map((_,i)=>(
                <tr key={i} className="border-b border-slate-100">
                  {[...Array(5)].map((_,j)=><td key={j} className="td"><div className="h-4 bg-slate-100 rounded animate-pulse"/></td>)}
                </tr>
              )) : filtered.map((l,i)=>(
                <tr key={i} className="table-row">
                  <td className="td text-xs text-slate-500 whitespace-nowrap">{fmtDate(l.created_at)}</td>
                  <td className="td font-medium text-slate-700">{l.full_name||'System'}</td>
                  <td className="td"><span className="badge bg-slate-100 text-slate-600 text-[10px]">{l.role||'—'}</span></td>
                  <td className="td"><span className={`badge text-[10px] ${ACTION_COLORS[l.action_type]||'bg-slate-100 text-slate-600'}`}>{l.action_type}</span></td>
                  <td className="td text-xs text-slate-500 max-w-xs truncate">{l.detail||'—'}</td>
                </tr>
              ))}
              {!loading && filtered.length===0 && <tr><td colSpan={5} className="td text-center py-12 text-slate-400">No matching records</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
