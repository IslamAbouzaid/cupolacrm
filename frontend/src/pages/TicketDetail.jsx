import React, { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useAuth, api } from '../context/AuthContext'
import { Save, ArrowLeft, Phone, Plus, Check, X } from 'lucide-react'

const STATUS_COLORS = { New:'bg-blue-100 text-blue-700','In Progress':'bg-indigo-100 text-indigo-700','Follow Up':'bg-amber-100 text-amber-700',Converted:'bg-emerald-100 text-emerald-700','Not Interested':'bg-slate-100 text-slate-500','No Answer':'bg-red-100 text-red-600','Wrong Number':'bg-red-100 text-red-600','Callback Requested':'bg-purple-100 text-purple-700' }

export default function TicketDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const isAdmin = ['Admin','TeamLeader'].includes(user?.role)

  const [ticket, setTicket] = useState(null)
  const [channels, setChannels] = useState([])
  const [statuses, setStatuses] = useState([])
  const [agents, setAgents] = useState([])
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState('')
  const [showAttempt, setShowAttempt] = useState(false)
  const [attempt, setAttempt] = useState({ is_connected:false, outcome:'', notes:'' })

  useEffect(() => {
    api(`/tickets/${id}`).then(setTicket).catch(()=>navigate('/tickets'))
    api('/channels').then(setChannels)
    api('/statuses').then(setStatuses)
    if (isAdmin) api('/users').then(u=>setAgents(u.filter(x=>x.is_active))).catch(()=>{})
  }, [id])

  const f = (k,v) => setTicket(t=>({...t,[k]:v}))

  const save = async () => {
    setSaving(true); setMsg('')
    try {
      await api(`/tickets/${id}`, { method:'PUT', body: ticket })
      setMsg('✓ Saved successfully')
    } catch(e) { setMsg('✗ ' + e.message) }
    setSaving(false)
  }

  const addAttempt = async () => {
    try {
      await api(`/tickets/${id}/attempts`, { method:'POST', body: attempt })
      const updated = await api(`/tickets/${id}`)
      setTicket(updated)
      setShowAttempt(false)
      setAttempt({ is_connected:false, outcome:'', notes:'' })
    } catch(e) { alert(e.message) }
  }

  const fmtDate = s => s ? new Date(s).toLocaleString('en-AE',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}) : '—'

  if (!ticket) return <div className="p-6 text-slate-500">Loading…</div>

  const Field = ({label, children}) => (
    <div>
      <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase tracking-wider">{label}</label>
      {children}
    </div>
  )

  return (
    <div className="p-6 max-w-3xl fade-in">
      <div className="flex items-center gap-3 mb-6">
        <button onClick={()=>navigate('/tickets')} className="p-2 hover:bg-slate-100 rounded-lg">
          <ArrowLeft size={16}/>
        </button>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-lg font-bold text-slate-800">{ticket.ticket_id}</h1>
            <span className={`badge ${STATUS_COLORS[ticket.status_name]||'bg-slate-100 text-slate-600'}`}>{ticket.status_name}</span>
            {ticket.is_converted && <span className="badge bg-emerald-100 text-emerald-700">✓ Converted</span>}
            {ticket.is_connected && <span className="badge bg-blue-100 text-blue-700">✓ Connected</span>}
          </div>
          <p className="text-xs text-slate-400 mt-0.5">Created {fmtDate(ticket.created_at)} by {ticket.created_by_name||'—'}</p>
        </div>
        <button onClick={save} disabled={saving} className="btn-primary flex items-center gap-2">
          <Save size={14}/>{saving?'Saving…':'Save'}
        </button>
      </div>

      {msg && <div className={`mb-4 rounded-lg px-4 py-3 text-sm ${msg.startsWith('✓')?'bg-emerald-50 text-emerald-700 border border-emerald-200':'bg-red-50 text-red-700 border border-red-200'}`}>{msg}</div>}

      <div className="card p-5 mb-4">
        <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-4">Customer</h2>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Customer Name"><input className="input" value={ticket.customer_name||''} onChange={e=>f('customer_name',e.target.value)}/></Field>
          <Field label="Mobile"><input className="input font-mono" value={ticket.mobile||''} onChange={e=>f('mobile',e.target.value)}/></Field>
          <Field label="Email"><input className="input" value={ticket.email||''} onChange={e=>f('email',e.target.value)}/></Field>
          <Field label="BP Number"><input className="input" value={ticket.bp_number||''} onChange={e=>f('bp_number',e.target.value)}/></Field>
          <Field label="Temp Order"><input className="input" value={ticket.temp_order||''} onChange={e=>f('temp_order',e.target.value)}/></Field>
        </div>
      </div>

      <div className="card p-5 mb-4">
        <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-4">Call Details</h2>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Channel">
            <select className="input" value={ticket.channel_id||''} onChange={e=>f('channel_id',e.target.value)}>
              {channels.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Status">
            <select className="input" value={ticket.status_id||''} onChange={e=>f('status_id',e.target.value)}>
              {statuses.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Field>
          {isAdmin && <Field label="Assigned Agent">
            <select className="input" value={ticket.assigned_agent_id||''} onChange={e=>f('assigned_agent_id',e.target.value)}>
              {agents.map(a=><option key={a.id} value={a.id}>{a.full_name}</option>)}
            </select>
          </Field>}
          <Field label="Follow-up Date">
            <input type="date" className="input" value={ticket.follow_up_date?.split('T')[0]||''} onChange={e=>f('follow_up_date',e.target.value)}/>
          </Field>
          <Field label="Outcome">
            <select className="input" value={ticket.outcome||''} onChange={e=>f('outcome',e.target.value)}>
              <option value="">Select outcome</option>
              {['Interested','Not Interested','Callback Requested','Wrong Number','Voicemail','No Answer','Converted'].map(o=><option key={o}>{o}</option>)}
            </select>
          </Field>
        </div>
        <div className="flex gap-6 mt-4">
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={!!ticket.is_connected} onChange={e=>f('is_connected',e.target.checked)} className="rounded"/>
            <span className="text-sm text-slate-700 font-medium">Connected</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={!!ticket.is_converted} onChange={e=>f('is_converted',e.target.checked)} className="rounded"/>
            <span className="text-sm text-slate-700 font-medium">Converted</span>
          </label>
        </div>
        {ticket.is_converted && (
          <div className="grid grid-cols-2 gap-4 mt-4 pt-4 border-t border-slate-100">
            <Field label="Converted Order ID"><input className="input" value={ticket.converted_order_id||''} onChange={e=>f('converted_order_id',e.target.value)}/></Field>
            <Field label="Sales Amount (AED)"><input type="number" className="input" value={ticket.sales_amount||''} onChange={e=>f('sales_amount',e.target.value)}/></Field>
          </div>
        )}
        <div className="mt-4">
          <Field label="Notes">
            <textarea className="input h-20 resize-none" value={ticket.notes||''} onChange={e=>f('notes',e.target.value)}/>
          </Field>
        </div>
      </div>

      {/* Call Attempts */}
      <div className="card p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Call Attempts ({ticket.attempts?.length||0})</h2>
          <button onClick={()=>setShowAttempt(s=>!s)} className="btn-secondary flex items-center gap-1.5 text-xs">
            <Phone size={12}/><Plus size={10}/> Add Attempt
          </button>
        </div>

        {showAttempt && (
          <div className="mb-4 bg-slate-50 rounded-lg p-4 border border-slate-200">
            <div className="grid grid-cols-2 gap-3 mb-3">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={attempt.is_connected} onChange={e=>setAttempt(a=>({...a,is_connected:e.target.checked}))} className="rounded"/>
                <span className="text-sm">Connected</span>
              </label>
              <select className="input text-sm" value={attempt.outcome} onChange={e=>setAttempt(a=>({...a,outcome:e.target.value}))}>
                <option value="">Select outcome</option>
                {['Connected - Interested','Connected - Not Interested','No Answer','Voicemail','Wrong Number','Callback Requested','Busy'].map(o=><option key={o}>{o}</option>)}
              </select>
            </div>
            <textarea className="input h-16 resize-none text-sm mb-3" placeholder="Notes…" value={attempt.notes} onChange={e=>setAttempt(a=>({...a,notes:e.target.value}))}/>
            <div className="flex gap-2">
              <button onClick={addAttempt} className="btn-success flex items-center gap-1.5 text-xs"><Check size={12}/> Save Attempt</button>
              <button onClick={()=>setShowAttempt(false)} className="btn-secondary flex items-center gap-1.5 text-xs"><X size={12}/> Cancel</button>
            </div>
          </div>
        )}

        {!ticket.attempts?.length ? (
          <p className="text-sm text-slate-400 text-center py-4">No call attempts recorded yet.</p>
        ) : (
          <div className="space-y-2">
            {ticket.attempts.map((a,i)=>(
              <div key={i} className="flex items-start gap-3 p-3 bg-slate-50 rounded-lg border border-slate-100">
                <div className={`mt-0.5 w-2 h-2 rounded-full flex-shrink-0 ${a.is_connected?'bg-emerald-500':'bg-red-400'}`}/>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-medium text-slate-700">{a.agent_name}</span>
                    {a.outcome && <span className="badge bg-slate-100 text-slate-600">{a.outcome}</span>}
                    <span className={`badge ${a.is_connected?'bg-emerald-100 text-emerald-700':'bg-red-100 text-red-600'}`}>{a.is_connected?'Connected':'Not connected'}</span>
                  </div>
                  {a.notes && <p className="text-xs text-slate-500 mt-1">{a.notes}</p>}
                </div>
                <span className="text-xs text-slate-400 flex-shrink-0">{fmtDate(a.attempt_date)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
