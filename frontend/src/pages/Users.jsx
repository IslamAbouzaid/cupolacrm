import React, { useState, useEffect } from 'react'
import { api } from '../context/AuthContext'
import { useAuth } from '../context/AuthContext'
import { Plus, Edit2, UserX, UserCheck, X, Check, Eye, EyeOff } from 'lucide-react'

const ROLE_COLORS = { Admin:'bg-red-100 text-red-700', TeamLeader:'bg-purple-100 text-purple-700', Agent:'bg-blue-100 text-blue-700' }
const BLANK = { full_name:'', username:'', password:'', role:'Agent', title:'', is_active:true }

export default function Users() {
  const { user: me } = useAuth()
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(null)   // null | 'new' | {user object}
  const [form, setForm] = useState(BLANK)
  const [showPass, setShowPass] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const load = async () => {
    setLoading(true)
    try { setUsers(await api('/users')) } catch {}
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  const openNew = () => { setForm(BLANK); setError(''); setModal('new') }
  const openEdit = u => { setForm({...u, password:'', is_active: !!u.is_active}); setError(''); setModal(u) }
  const closeModal = () => { setModal(null); setSuccess('') }

  const f = (k,v) => setForm(prev=>({...prev,[k]:v}))

  const save = async () => {
    if (!form.full_name || !form.username) return setError('Name and username are required')
    if (modal==='new' && !form.password) return setError('Password is required for new users')
    if (form.password && form.password.length < 6) return setError('Password must be at least 6 characters')
    setSaving(true); setError('')
    try {
      if (modal==='new') {
        await api('/users', { method:'POST', body: form })
        setSuccess('User created successfully')
      } else {
        const body = {...form}
        if (!body.password) delete body.password
        await api(`/users/${modal.id}`, { method:'PUT', body })
        setSuccess('User updated successfully')
      }
      await load()
      setTimeout(closeModal, 1200)
    } catch(e) { setError(e.message) }
    setSaving(false)
  }

  const deactivate = async (u) => {
    if (!confirm(`${u.is_active?'Deactivate':'Reactivate'} user "${u.full_name}"?`)) return
    try {
      await api(`/users/${u.id}`, { method:'PUT', body:{...u, is_active: !u.is_active} })
      await load()
    } catch(e) { alert(e.message) }
  }

  const fmtDate = s => s ? new Date(s).toLocaleDateString('en-AE',{day:'2-digit',month:'short',year:'numeric'}) : '—'

  return (
    <div className="p-6 fade-in">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-slate-800">User Management</h1>
          <p className="text-sm text-slate-500 mt-0.5">{users.length} users · Manage access and roles</p>
        </div>
        <button onClick={openNew} className="btn-primary flex items-center gap-2">
          <Plus size={14}/> Add User
        </button>
      </div>

      <div className="card overflow-hidden">
        <table className="w-full">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="th">Name</th>
              <th className="th">Username</th>
              <th className="th">Role</th>
              <th className="th">Title</th>
              <th className="th">Status</th>
              <th className="th">Last Login</th>
              <th className="th">Joined</th>
              <th className="th">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? [...Array(5)].map((_,i)=>(
              <tr key={i} className="border-b border-slate-100">
                {[...Array(8)].map((_,j)=><td key={j} className="td"><div className="h-4 bg-slate-100 rounded animate-pulse"/></td>)}
              </tr>
            )) : users.map(u=>(
              <tr key={u.id} className={`table-row ${!u.is_active?'opacity-50':''}`}>
                <td className="td">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-navy-100 text-navy-700 flex items-center justify-center text-xs font-semibold flex-shrink-0">
                      {u.full_name.split(' ').map(n=>n[0]).join('').slice(0,2)}
                    </div>
                    <span className="font-medium text-slate-800">{u.full_name}</span>
                  </div>
                </td>
                <td className="td font-mono text-xs text-slate-600">{u.username}</td>
                <td className="td"><span className={`badge ${ROLE_COLORS[u.role]||'bg-slate-100 text-slate-600'}`}>{u.role}</span></td>
                <td className="td text-xs text-slate-500">{u.title||'—'}</td>
                <td className="td"><span className={`badge ${u.is_active?'bg-emerald-100 text-emerald-700':'bg-slate-100 text-slate-400'}`}>{u.is_active?'Active':'Inactive'}</span></td>
                <td className="td text-xs text-slate-500">{fmtDate(u.last_login)}</td>
                <td className="td text-xs text-slate-500">{fmtDate(u.joining_date)}</td>
                <td className="td">
                  <div className="flex items-center gap-1">
                    <button onClick={()=>openEdit(u)} className="p-1.5 hover:bg-slate-100 rounded text-slate-500 hover:text-navy-700" title="Edit">
                      <Edit2 size={13}/>
                    </button>
                    {u.id !== me?.id && (
                      <button onClick={()=>deactivate(u)} className={`p-1.5 rounded ${u.is_active?'hover:bg-red-50 text-slate-400 hover:text-red-600':'hover:bg-emerald-50 text-slate-400 hover:text-emerald-600'}`}
                        title={u.is_active?'Deactivate':'Reactivate'}>
                        {u.is_active ? <UserX size={13}/> : <UserCheck size={13}/>}
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Modal */}
      {modal !== null && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md fade-in">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h2 className="text-lg font-semibold text-slate-800">{modal==='new'?'Add New User':'Edit User'}</h2>
              <button onClick={closeModal} className="p-1.5 hover:bg-slate-100 rounded-lg"><X size={16}/></button>
            </div>
            <div className="p-6 space-y-4">
              {error && <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-3 text-sm">{error}</div>}
              {success && <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-lg px-4 py-3 text-sm flex items-center gap-2"><Check size={14}/>{success}</div>}

              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Full Name *</label>
                  <input className="input" value={form.full_name} onChange={e=>f('full_name',e.target.value)} placeholder="e.g. Ahmed Hafez"/>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Username *</label>
                  <input className="input" value={form.username} onChange={e=>f('username',e.target.value)} placeholder="Login username"/>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Password {modal!=='new'&&'(leave blank to keep)'}</label>
                  <div className="relative">
                    <input className="input pr-9" type={showPass?'text':'password'} value={form.password}
                      onChange={e=>f('password',e.target.value)} placeholder={modal==='new'?'Required':'Keep existing'}/>
                    <button type="button" onClick={()=>setShowPass(s=>!s)} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400">
                      {showPass?<EyeOff size={14}/>:<Eye size={14}/>}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Role *</label>
                  <select className="input" value={form.role} onChange={e=>f('role',e.target.value)}>
                    <option value="Agent">Agent</option>
                    <option value="TeamLeader">Team Leader</option>
                    <option value="Admin">Admin</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Title</label>
                  <input className="input" value={form.title||''} onChange={e=>f('title',e.target.value)} placeholder="e.g. Senior Agent"/>
                </div>
                {modal!=='new' && (
                  <div className="col-span-2">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={form.is_active} onChange={e=>f('is_active',e.target.checked)} className="rounded"/>
                      <span className="text-sm font-medium text-slate-700">Account is active</span>
                    </label>
                  </div>
                )}
              </div>
            </div>
            <div className="flex gap-3 px-6 pb-6">
              <button onClick={save} disabled={saving} className="btn-primary flex-1 flex items-center justify-center gap-2">
                {saving?'Saving…':<><Check size={14}/>{modal==='new'?'Create User':'Save Changes'}</>}
              </button>
              <button onClick={closeModal} className="btn-secondary">Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
