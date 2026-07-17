import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth, api } from '../context/AuthContext'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import { Phone, PhoneCall, PhoneOff, TrendingUp, DollarSign, Calendar, AlertTriangle, Plus, RefreshCw } from 'lucide-react'

const COLORS = ['#1F4E79','#2E75B6','#378ADD','#60a5fa','#93c5fd']

function KPICard({ icon: Icon, label, value, sub, color='navy' }) {
  const colors = { navy:'text-navy-700 bg-navy-50', green:'text-emerald-700 bg-emerald-50', amber:'text-amber-700 bg-amber-50', red:'text-red-700 bg-red-50' }
  return (
    <div className="kpi-card flex items-start gap-4">
      <div className={`p-2.5 rounded-lg ${colors[color]}`}>
        <Icon size={20}/>
      </div>
      <div>
        <div className="text-2xl font-bold text-slate-800">{value ?? '—'}</div>
        <div className="text-xs font-medium text-slate-500 mt-0.5">{label}</div>
        {sub && <div className="text-xs text-slate-400 mt-0.5">{sub}</div>}
      </div>
    </div>
  )
}

export default function Dashboard() {
  const { user } = useAuth()
  const isAdmin = ['Admin','TeamLeader'].includes(user?.role)
  const today = new Date().toISOString().split('T')[0]
  const monthStart = today.slice(0,8) + '01'

  const [kpis, setKpis] = useState(null)
  const [agents, setAgents] = useState([])
  const [channels, setChannels] = useState([])
  const [followUps, setFollowUps] = useState([])
  const [loading, setLoading] = useState(true)

  const load = async () => {
    setLoading(true)
    try {
      const [k, f] = await Promise.all([
        api(`/dashboard/kpis?from=${monthStart}&to=${today}`),
        api('/dashboard/follow-ups')
      ])
      setKpis(k)
      setFollowUps(f)
      if (isAdmin) {
        const [a, c] = await Promise.all([
          api(`/dashboard/agent-performance?from=${monthStart}&to=${today}`),
          api(`/dashboard/channel-performance?from=${monthStart}&to=${today}`)
        ])
        setAgents(a)
        setChannels(c)
      }
    } catch(e) { console.error(e) }
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const fmtCurrency = n => `AED ${Number(n||0).toLocaleString('en-AE', {minimumFractionDigits:0})}`

  return (
    <div className="p-6 fade-in">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Dashboard</h1>
          <p className="text-sm text-slate-500 mt-0.5">Welcome back, {user?.full_name} · {new Date().toLocaleDateString('en-AE', {weekday:'long', day:'numeric', month:'long'})}</p>
        </div>
        <div className="flex gap-2">
          <button onClick={load} className="btn-secondary flex items-center gap-2">
            <RefreshCw size={14}/> Refresh
          </button>
          <Link to="/tickets/new" className="btn-primary flex items-center gap-2">
            <Plus size={14}/> New Ticket
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          {[...Array(6)].map((_,i) => <div key={i} className="kpi-card h-24 animate-pulse bg-slate-100"/>)}
        </div>
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4 mb-6">
            <KPICard icon={Phone} label="Total Calls" value={kpis?.total} sub="This month" color="navy"/>
            <KPICard icon={PhoneCall} label="Connected" value={kpis?.connected} color="green"/>
            <KPICard icon={PhoneOff} label="Not Connected" value={kpis?.not_connected} color="red"/>
            <KPICard icon={TrendingUp} label="Converted" value={kpis?.converted} sub={`${kpis?.conv_rate||0}% rate`} color="green"/>
            <KPICard icon={DollarSign} label="Sales Value" value={fmtCurrency(kpis?.total_sales)} color="navy"/>
            <KPICard icon={Calendar} label="Follow-ups Today" value={kpis?.follow_up_due} color={kpis?.follow_up_due>0?'amber':'navy'}/>
          </div>

          {isAdmin && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
              {/* Channel chart */}
              <div className="card p-5">
                <h2 className="text-sm font-semibold text-slate-700 mb-4">Channel Performance</h2>
                <ResponsiveContainer width="100%" height={180}>
                  <BarChart data={channels} margin={{top:0,right:0,left:-20,bottom:0}}>
                    <XAxis dataKey="name" tick={{fontSize:11}} axisLine={false} tickLine={false}/>
                    <YAxis tick={{fontSize:11}} axisLine={false} tickLine={false}/>
                    <Tooltip contentStyle={{fontSize:12,borderRadius:8,border:'1px solid #e2e8f0'}}/>
                    <Bar dataKey="total" name="Total" radius={[4,4,0,0]}>
                      {channels.map((_,i)=><Cell key={i} fill={COLORS[i%COLORS.length]}/>)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Agent leaderboard */}
              <div className="card p-5">
                <h2 className="text-sm font-semibold text-slate-700 mb-4">Agent Leaderboard — This Month</h2>
                <div className="space-y-2">
                  {agents.slice(0,6).map((a,i) => (
                    <div key={a.id} className="flex items-center gap-3">
                      <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${i===0?'bg-gold-400 text-navy-900':i===1?'bg-slate-300 text-slate-700':i===2?'bg-amber-700 text-white':'bg-slate-100 text-slate-500'}`}>{i+1}</div>
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-center">
                          <span className="text-sm text-slate-700 truncate">{a.full_name}</span>
                          <span className="text-xs font-semibold text-navy-700 ml-2">{a.conv_rate}%</span>
                        </div>
                        <div className="mt-1 h-1.5 bg-slate-100 rounded-full">
                          <div className="h-full bg-navy-500 rounded-full" style={{width:`${Math.min(a.conv_rate||0,100)}%`}}/>
                        </div>
                      </div>
                      <div className="text-xs text-slate-400 w-16 text-right">{a.total} calls</div>
                    </div>
                  ))}
                  {agents.length === 0 && <p className="text-sm text-slate-400 text-center py-4">No data yet</p>}
                </div>
              </div>
            </div>
          )}

          {/* Follow-ups due */}
          {followUps.length > 0 && (
            <div className="card p-5">
              <div className="flex items-center gap-2 mb-4">
                <AlertTriangle size={16} className="text-amber-500"/>
                <h2 className="text-sm font-semibold text-slate-700">Follow-ups Due Today ({followUps.length})</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead><tr className="border-b border-slate-100">
                    <th className="th">Ticket</th><th className="th">Customer</th>
                    <th className="th">Mobile</th><th className="th">Agent</th>
                    <th className="th">Status</th><th className="th"></th>
                  </tr></thead>
                  <tbody>
                    {followUps.slice(0,10).map(t=>(
                      <tr key={t.id} className="table-row">
                        <td className="td font-mono text-xs text-navy-600">{t.ticket_id}</td>
                        <td className="td">{t.customer_name||'—'}</td>
                        <td className="td">{t.mobile}</td>
                        <td className="td">{t.agent_name||'—'}</td>
                        <td className="td"><span className="badge bg-amber-100 text-amber-700">{t.status_name}</span></td>
                        <td className="td"><Link to={`/tickets/${t.id}`} className="text-navy-600 hover:underline text-xs">Open →</Link></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
