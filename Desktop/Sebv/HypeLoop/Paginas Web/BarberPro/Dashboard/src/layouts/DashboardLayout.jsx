import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { LayoutDashboard, Calendar, Scissors, Users, Settings, LogOut, Shield } from 'lucide-react'

export default function DashboardLayout() {
    const { user, role, signOut } = useAuth()
    const navigate = useNavigate()
    const location = useLocation()

    const handleSignOut = async () => {
        await signOut()
        navigate('/login')
    }

    const navItems = [
        { path: '/', icon: LayoutDashboard, label: 'Resumen' },
        { path: '/appointments', icon: Calendar, label: 'Citas' },
        ...(role === 'barber' ? [{ path: '/services', icon: Scissors, label: 'Servicios' }] : []),
        ...(role === 'admin' ? [
            { path: '/staff', icon: Users, label: 'Personal' },
            { path: '/config', icon: Settings, label: 'Configuración' }
        ] : []),
    ]

    return (
        <div className="min-h-screen bg-background-dark flex font-display antialiased">
            {/* Sidebar */}
            <aside className="w-72 bg-surface border-r border-surface-border flex flex-col backdrop-blur-sm">
                <div className="p-8 border-b border-surface-border">
                    <div className="flex items-center gap-3 mb-1">
                        <div className="size-10 rounded-full border border-primary/40 bg-surface-highlight flex items-center justify-center">
                            <span className="font-serif text-primary font-bold text-lg tracking-tighter">BP</span>
                        </div>
                        <div>
                            <h1 className="text-xl font-bold text-white tracking-tight">BarberPro</h1>
                            <p className="text-xs text-text-muted/60 mt-0.5">Dashboard</p>
                        </div>
                    </div>
                </div>

                <nav className="flex-1 p-4 space-y-1">
                    {navItems.map((item) => {
                        const Icon = item.icon
                        const isActive = location.pathname === item.path || (item.path === '/' && location.pathname === '/')
                        return (
                            <Link
                                key={item.path}
                                to={item.path}
                                className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all duration-300 group glow-border ${
                                    isActive
                                        ? 'bg-primary/10 border border-primary/30 text-primary shadow-lg shadow-primary/5'
                                        : 'text-text-muted/70 hover:bg-surface-highlight hover:text-primary border border-transparent'
                                }`}
                            >
                                <Icon className={`w-5 h-5 transition-transform ${isActive ? 'scale-110' : 'group-hover:scale-110'}`} />
                                <span className={isActive ? 'font-semibold' : ''}>{item.label}</span>
                            </Link>
                        )
                    })}
                </nav>

                <div className="p-4 border-t border-surface-border">
                    <div className="flex items-center gap-3 px-4 py-3 mb-3 rounded-lg bg-surface-highlight/30">
                        {role === 'admin' && (
                            <div className="size-8 rounded-full bg-primary/20 flex items-center justify-center border border-primary/30">
                                <Shield className="w-4 h-4 text-primary" />
                            </div>
                        )}
                        <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-text-main truncate">{user?.email}</p>
                            <p className="text-xs text-text-muted capitalize">{role}</p>
                        </div>
                    </div>
                    <button
                        onClick={handleSignOut}
                        className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium text-text-muted hover:bg-red-500/10 hover:text-red-500 hover:border-red-500/20 border border-transparent transition-all duration-300"
                    >
                        <LogOut className="w-5 h-5" />
                        <span>Cerrar Sesión</span>
                    </button>
                </div>
            </aside>

            {/* Main Content */}
            <main className="flex-1 overflow-auto">
                <div className="max-w-7xl mx-auto p-8">
                    <Outlet />
                </div>
            </main>
        </div>
    )
}
