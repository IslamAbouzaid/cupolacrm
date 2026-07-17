import React, { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth, api } from '../context/AuthContext'
import { AlertTriangle, CheckCircle, Save, X } from 'lucide-react'

export default function NewTicket() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const isAdmin = ['Admin','TeamLeader'].includes(user?.role)
  const mobileTimer = useRef(null)

  const [channels, setChannels] = useState([])
  const [statuses, setStatuses] = useState([])
  const [agents, setAgents] = useState([])
  const [dupWarning, setDupWarning] = useState(null)
  const [overrideDup, setOverrideDup] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [form, setForm] = useState({
    customer_name:'', mobile:'', email:'', bp_number:'', temp_order:'',
    channel_id:'', assigned_agent_id: isAdmin ? '' : user?.id,
    status_id:'', call_date: new Date().toISOString().slice(0,16),
    follow_up_date:'', is_connected:false, is_converted:false,
    converted_order_id:'', sales_amount:'', outcome:'', notes:''
  })

  useEffect(() => {
    api('/channels').then(setChannels).catch(()=>{})
    api('/statuses').then(setStatuses).catch(()=>{})
    if (isAdmin) api('/users').then(u=>setAgents(u.filter(x=>x.is_active && x.role!=='Admin'))).catch(()=>{})
  }, [])

  const selectedChannel = channels.find(c=>String(c.id)===String(form.channel_id))
  const requiresBP = selectedChannel?.requires_bp

  // Real-time duplicate check
  const checkDup = async (mobile, email, tempOrder) => {
    if (!mobile && !email && !tempOrder) { setDupWarning(null); return }
    try {
      const r = await api('/tickets/check-duplicate', { method:'POST', body:{ mobile, email, temp_order: tempOrder } })
      if (r.is_duplicate) setDupWarning(r.matches)
      else setDupWarning(null)
    } catch {}
  }

  const f = (k,v) => {
    setForm(prev => ({...prev,[k]:v}))
    if (['mobile','email','temp_order'].includes(k)) {
      clearTimeout(mobileTimer.current)
      const next = {...form,[k]:v}
      mobileTimer.current = setTimeout(() => checkDup(next.mobile, next.email, next.temp_order), 600)
    }
  }

  const handleSubmit = async e => {
    e.preventDefault()
    setError('')
    if (!form.mobile) return setError('Mobile number is required')
    if (!form.channel_id) return setError('Channel is required')
    if (requiresBP && !form.bp_number) return setError('BP Number is required for CRM channel')
    if (!isAdmin && !form.assigned_agent_id) form.assigned_agent_id = user.id

    setSaving(true)
    try {
      const body = { ...form, override_duplicate: overrideDup,
        sales_amount: form.sales_amount ? parseFloat(form.sales_amount) : 0 }
      const r = await api('/tickets', { method:'POST', body })
      setSuccess(`Ticket created: ${r.ticket_id}`)
      setTimeout(() => navigate(`/tickets/${r.id}`), 1200)
    } catch(err) {
      if (err.message.includes('Duplicate')) {
        setDupWarning([err.message])
      } else {
        setError(err.message)
      }
    } finally { setSaving(false) }
  }

  const Section = ({title, children}) => (
    <div className="card p-5 mb-4">
      <h2 className="text-sm font-semibold text-slate-600 uppercase tracking-wider mb-4 pb-2 border-b border-slate-100">{title}</h2>
      {children}
    </div>
  )
  const Row = ({children}) => <div className="grid grid-cols-1 md:grid-cols-2 gap-4">{children}</div>
  const Field = ({label, required, children}) => (
    <div>
      <label className="block text-xs font-semibold text-slate-600 mb-1.5">{label}{required&&<span className="text-red-500 ml-0.5">*</span>}</label>
      {children}
    </div>
  )

  return (
    <div className="p-6 max-w-3xl fade-in">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-slate-800">New Ticket</h1>
          <p className="text-sm text-slate-500 mt-0.5">Create a new customer call record</p>
        </div>
        <button onClick={()=>navigate('/tickets')} className="btn-secondary flex items-center gap-2">
          <X size={14}/> Cancel
        </button>
      </div>

      {error && <div className="mb-4 bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-3 text-sm flex gap-2"><AlertTriangle size={16}/>{error}</div>}
      {success && <div className="mb-4 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-lg px-4 py-3 text-sm flex gap-2"><CheckCircle size={16}/>{success}</div>}

      {/* Duplicate warning */}
      {dupWarning && (
        <div className="mb-4 bg-amber-50 border border-amber-300 rounded-lg p-4">
          <div className="flex items-start gap-2">
            <AlertTriangle size={16} className="text-amber-600 mt-0.5 flex-shrink-0"/>
            <div>
              <p className="text-sm font-semibold text-amber-800">Duplicate detected in the last 3 days:</p>
              <ul className="mt-1 text-sm text-amber-700 list-disc list-inside">
                {dupWarning.map((m,i)=><li key={i}>{m}</li>)}
              </ul>
              {isAdmin ? (
                <label className="flex items-center gap-2 mt-3 cursor-pointer">
                  <input type="checkbox" checked={overrideDup} onChange={e=>setOverrideDup(e.target.checked)} className="rounded"/>
                  <span className="text-sm text-amber-800 font-medium">Override and save anyway (will be logged)</span>
                </label>
              ) : (
                <p className="mt-2 text-sm text-amber-800 font-medium">Contact your Team Leader to proceed.</p>
              )}
            </div>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <Section title="Customer Information">
          <Row>
            <Field label="Customer Name"><input className="input" value={form.customer_name} onChange={e=>f('customer_name',e.target.value)} placeholder="Full name"/></Field>
            <Field label="Mobile Number" required>
              <input className="input" value={form.mobile} onChange={e=>f('mobile',e.target.value)} placeholder="05XXXXXXXX" required/>
            </Field>
            <Field label="Email Address"><input type="email" className="input" value={form.email} onChange={e=>f('email',e.target.value)} placeholder="email@example.com"/></Field>
            <Field label="Temp Order Number"><input className="input" value={form.temp_order} onChange={e=>f('temp_order',e.target.value)} placeholder="Order number"/></Field>
          </Row>
        </Section>

        <Section title="Call Details">
          <Row>
            <Field label="Channel" required>
              <select className="input" value={form.channel_id} onChange={e=>f('channel_id',e.target.value)} required>
                <option value="">Select channel</option>
                {channels.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label={`BP Number${requiresBP?' *':''}`}>
              <input className={`input ${requiresBP?'ring-1 ring-amber-400':''}`} value={form.bp_number}
                onChange={e=>f('bp_number',e.target.value)} disabled={!requiresBP && !form.bp_number}
                placeholder={requiresBP?"Required for CRM":"Not required"}
                style={{background: requiresBP?'#fffbeb':''}}/>
            </Field>
            <Field label="Call Date">
              <input type="datetime-local" className="input" value={form.call_date} onChange={e=>f('call_date',e.target.value)}/>
            </Field>
            <Field label="Follow-up Date">
              <input type="date" className="input" value={form.follow_up_date} onChange={e=>f('follow_up_date',e.target.value)}/>
            </Field>
            {isAdmin && (
              <Field label="Assigned Agent">
                <select className="input" value={form.assigned_agent_id} onChange={e=>f('assigned_agent_id',e.target.value)}>
                  <option value="">Select agent</option>
                  {agents.map(a=><option key={a.id} value={a.id}>{a.full_name}</option>)}
                </select>
              </Field>
            )}
            <Field label="Status">
              <select className="input" value={form.status_id} onChange={e=>f('status_id',e.target.value)}>
                <option value="">Select status</option>
                {statuses.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </Field>
          </Row>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4">
            <label className="flex items-center gap-2 cursor-pointer p-3 border border-slate-200 rounded-lg hover:bg-slate-50">
              <input type="checkbox" checked={form.is_connected} onChange={e=>f('is_connected',e.target.checked)} className="rounded"/>
              <span className="text-sm font-medium text-slate-700">Connected</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer p-3 border border-slate-200 rounded-lg hover:bg-slate-50">
              <input type="checkbox" checked={form.is_converted} onChange={e=>f('is_converted',e.target.checked)} className="rounded"/>
              <span className="text-sm font-medium text-slate-700">Converted</span>
            </label>
            {form.is_converted && <>
              <Field label="Order ID"><input className="input" value={form.converted_order_id} onChange={e=>f('converted_order_id',e.target.value)}/></Field>
              <Field label="Sales Amount (AED)"><input type="number" className="input" value={form.sales_amount} onChange={e=>f('sales_amount',e.target.value)} placeholder="0.00"/></Field>
            </>}
          </div>
        </Section>

        <Section title="Notes & Outcome">
          <Row>
            <Field label="Outcome">
              <select className="input" value={form.outcome} onChange={e=>f('outcome',e.target.value)}>
                <option value="">Select outcome</option>
                {['Interested','Not Interested','Callback Requested','Wrong Number','Voicemail','No Answer','Converted'].map(o=><option key={o}>{o}</option>)}
              </select>
            </Field>
            <div/>
          </Row>
          <div className="mt-4">
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">Notes</label>
            <textarea className="input h-24 resize-none" value={form.notes} onChange={e=>f('notes',e.target.value)} placeholder="Add any notes or comments…"/>
          </div>
        </Section>

        <div className="flex gap-3 mt-2">
          <button type="submit" disabled={saving || (dupWarning && !overrideDup && !isAdmin)}
            className="btn-primary flex items-center gap-2 px-6">
            <Save size={14}/>{saving?'Saving…':'Save Ticket'}
          </button>
          <button type="button" onClick={()=>navigate('/tickets')} className="btn-secondary">Cancel</button>
        </div>
      </form>
    </div>
  )
}
