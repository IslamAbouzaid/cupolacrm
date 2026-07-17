import React from 'react'
import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { LayoutDashboard, Ticket, Users, BarChart2, ClipboardList, LogOut, Plus } from 'lucide-react'

export default function Layout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const isAdmin = ['Admin','TeamLeader'].includes(user?.role)

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  return (
    <div className="flex">
      <aside className="sidebar">
        {/* Logo */}
        <div className="px-4 py-5 border-b border-navy-800">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-gold-400 rounded-lg flex items-center justify-center">
              <span className="text-navy-900 font-bold text-sm">SC</span>
            </div>
            <div>
              <div className="text-white font-semibold text-sm leading-tight">Samsung CRM</div>
              <div className="text-navy-400 text-[10px] leading-tight">Cupola Teleservices</div>
            </div>
          </div>
        </div>

        {/* User badge */}
        <div className="px-4 py-3 border-b border-navy-800">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-full bg-navy-600 flex items-center justify-center text-white text-xs font-semibold flex-shrink-0">
              {user?.full_name?.split(' ').map(n=>n[0]).join('').slice(0,2)}
            </div>
            <div className="min-w-0">
              <div className="text-white text-xs font-medium truncate">{user?.full_name}</div>
              <div className="text-navy-400 text-[10px]">{user?.role}</div>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          <NavLink to="/" end className={({isActive})=>`sidebar-link ${isActive?'active':''}`}>
            <LayoutDashboard size={16}/><span>Dashboard</span>
          </NavLink>
          <NavLink to="/tickets" className={({isActive})=>`sidebar-link ${isActive?'active':''}`}>
            <Ticket size={16}/><span>Tickets</span>
          </NavLink>
          <NavLink to="/tickets/new" className={({isActive})=>`sidebar-link ${isActive?'active':''}`}>
            <Plus size={16}/><span>New Ticket</span>
          </NavLink>
          {isAdmin && <>
            <div className="pt-3 pb-1 px-1 text-[10px] font-semibold text-navy-500 uppercase tracking-wider">Admin</div>
            <NavLink to="/users" className={({isActive})=>`sidebar-link ${isActive?'active':''}`}>
              <Users size={16}/><span>Users</span>
            </NavLink>
            <NavLink to="/reports" className={({isActive})=>`sidebar-link ${isActive?'active':''}`}>
              <BarChart2 size={16}/><span>Reports</span>
            </NavLink>
            <NavLink to="/audit" className={({isActive})=>`sidebar-link ${isActive?'active':''}`}>
              <ClipboardList size={16}/><span>Audit Log</span>
            </NavLink>
          </>}
        </nav>

        {/* Logout */}
        <div className="px-3 pb-4 border-t border-navy-800 pt-3">
          <button onClick={handleLogout} className="sidebar-link w-full text-left text-red-400 hover:text-red-300 hover:bg-red-900/20">
            <LogOut size={16}/><span>Logout</span>
          </button>
          <div className="mt-3 px-1 text-[9px] text-navy-600 leading-relaxed">
            Developed by Islam Abouzaid<br/>Cupola Teleservices
          </div>
        </div>
      </aside>

      <main className="main-content flex-1">
        <Outlet />
      </main>
    </div>
  )
}
