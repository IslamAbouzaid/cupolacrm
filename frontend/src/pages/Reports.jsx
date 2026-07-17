import React, { useState, useEffect } from 'react'
import { api } from '../context/AuthContext'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line, CartesianGrid, Legend } from 'recharts'
import { Download } from 'lucide-react'

function downloadCSV(data, filename) {
  if (!data.length) return
  const headers = Object.keys(data[0])
  const rows = data.map(r => headers.map(h => JSON.stringify(r[h]??'')).join(','))
  const csv = [headers.join(','), ...rows].join('\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv], {type:'text/csv'}))
  a.download = filename + '.csv'
  a.click()
}

export default function Reports() {
  const today = new Date().toISOString().split('T')[0]
  const monthStart = today.slice(0,8) + '01'
  const [from, setFrom] = useState(monthStart)
  const [to, setTo] = useState(today)
  const [agents, setAgents] = useState([])
  const [channels, setChannels] = useState([])
  const [daily, setDaily] = useState([])
  const [loading, setLoading] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const [a, c, d] = await Promise.all([
        api(`/dashboard/agent-performance?from=${from}&to=${to}`),
        api(`/dashboard/channel-performance?from=${from}&to=${to}`),
        api(`/reports/daily-summary?from=${from}&to=${to}`)
      ])
      setAgents(a); setChannels(c); setDaily(d)
    } catch(e) { console.error(e) }
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const fmtCurrency = n => `AED ${Number(n||0).toLocaleString()}`

  return (
    <div className="p-6 fade-in">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Reports</h1>
          <p className="text-sm text-slate-500 mt-0.5">Performance analytics and data export</p>
        </div>
      </div>

      {/* Date filters */}
      <div className="card p-4 mb-6 flex flex-wrap items-end gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-500 mb-1">From</label>
          <input type="date" className="input w-40" value={from} onChange={e=>setFrom(e.target.value)}/>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-500 mb-1">To</label>
          <input type="date" className="input w-40" value={to} onChange={e=>setTo(e.target.value)}/>
        </div>
        <button onClick={load} className="btn-primary">{loading?'Loading…':'Apply'}</button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Agent Performance */}
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-700">Agent Performance</h2>
            <button onClick={()=>downloadCSV(agents,'agent-performance')} className="btn-secondary flex items-center gap-1.5 text-xs py-1.5"><Download size={12}/>Export CSV</button>
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={agents} margin={{left:-20}}>
              <XAxis dataKey="full_name" tick={{fontSize:10}} axisLine={false} tickLine={false} tickFormatter={n=>n.split(' ')[0]}/>
              <YAxis tick={{fontSize:10}} axisLine={false} tickLine={false}/>
              <Tooltip contentStyle={{fontSize:12,borderRadius:8}}/>
              <Legend iconSize={10} wrapperStyle={{fontSize:11}}/>
              <Bar dataKey="total" name="Total" fill="#1F4E79" radius={[3,3,0,0]}/>
              <Bar dataKey="converted" name="Converted" fill="#10b981" radius={[3,3,0,0]}/>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Channel Performance */}
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-700">Channel Performance</h2>
            <button onClick={()=>downloadCSV(channels,'channel-performance')} className="btn-secondary flex items-center gap-1.5 text-xs py-1.5"><Download size={12}/>Export CSV</button>
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={channels} margin={{left:-20}}>
              <XAxis dataKey="name" tick={{fontSize:11}} axisLine={false} tickLine={false}/>
              <YAxis tick={{fontSize:11}} axisLine={false} tickLine={false}/>
              <Tooltip contentStyle={{fontSize:12,borderRadius:8}} formatter={(v,n)=> n==='revenue'?[fmtCurrency(v),n]:[v,n]}/>
              <Legend iconSize={10} wrapperStyle={{fontSize:11}}/>
              <Bar dataKey="total" name="Total" fill="#2E75B6" radius={[3,3,0,0]}/>
              <Bar dataKey="converted" name="Converted" fill="#10b981" radius={[3,3,0,0]}/>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Agent detail table */}
      <div className="card p-5 mb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-slate-700">Agent Detail</h2>
          <button onClick={()=>downloadCSV(agents,'agent-detail')} className="btn-secondary flex items-center gap-1.5 text-xs py-1.5"><Download size={12}/>Export CSV</button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="border-b border-slate-100">
              <tr><th className="th">Agent</th><th className="th">Total</th><th className="th">Connected</th><th className="th">Converted</th><th className="th">Conv %</th><th className="th">Revenue</th></tr>
            </thead>
            <tbody>
              {agents.map((a,i)=>(
                <tr key={i} className="table-row">
                  <td className="td font-medium">{a.full_name}</td>
                  <td className="td">{a.total}</td>
                  <td className="td">{a.connected}</td>
                  <td className="td">{a.converted}</td>
                  <td className="td"><span className={`badge ${a.conv_rate>=50?'bg-emerald-100 text-emerald-700':a.conv_rate>=25?'bg-amber-100 text-amber-700':'bg-red-100 text-red-700'}`}>{a.conv_rate}%</span></td>
                  <td className="td font-medium text-navy-700">{fmtCurrency(a.sales)}</td>
                </tr>
              ))}
              {!agents.length && <tr><td colSpan={6} className="td text-center py-8 text-slate-400">No data in this period</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {/* Daily Summary */}
      <div className="card p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-slate-700">Daily Summary</h2>
          <button onClick={()=>downloadCSV(daily,'daily-summary')} className="btn-secondary flex items-center gap-1.5 text-xs py-1.5"><Download size={12}/>Export CSV</button>
        </div>
        <div className="overflow-x-auto max-h-80">
          <table className="w-full">
            <thead className="bg-slate-50 border-b border-slate-200 sticky top-0">
              <tr><th className="th">Day</th><th className="th">Agent</th><th className="th">Channel</th><th className="th">Total</th><th className="th">Connected</th><th className="th">Converted</th><th className="th">Revenue</th></tr>
            </thead>
            <tbody>
              {daily.map((r,i)=>(
                <tr key={i} className="table-row">
                  <td className="td text-xs font-medium text-slate-600">{r.day}</td>
                  <td className="td">{r.agent||'—'}</td>
                  <td className="td"><span className="badge bg-slate-100 text-slate-600">{r.channel||'—'}</span></td>
                  <td className="td">{r.total}</td>
                  <td className="td">{r.connected}</td>
                  <td className="td">{r.converted}</td>
                  <td className="td text-navy-700 font-medium">{fmtCurrency(r.revenue)}</td>
                </tr>
              ))}
              {!daily.length && <tr><td colSpan={7} className="td text-center py-8 text-slate-400">No data in this period</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
