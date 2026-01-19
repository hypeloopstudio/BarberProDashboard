import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { DollarSign, CalendarCheck, Users, TrendingUp, Loader2 } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

const StatCard = ({ title, value, icon: Icon, color, loading }) => (
    <div className="group bg-surface border border-surface-border p-6 rounded-xl hover:border-primary/30 transition-all duration-300 hover:shadow-2xl hover:shadow-primary/5 glow-border">
        <div className="flex items-start justify-between">
            <div className="flex-1">
                <p className="text-text-muted/70 text-xs font-medium uppercase tracking-wider mb-3">{title}</p>
                <div className="h-10 mt-1 flex items-center">
                    {loading ? (
                        <Loader2 className="w-5 h-5 animate-spin text-primary" />
                    ) : (
                        <h3 className="text-3xl font-bold text-white tracking-tight">{value}</h3>
                    )}
                </div>
            </div>
            <div className={`p-3 rounded-lg bg-primary/10 border border-primary/20 group-hover:bg-primary/20 transition-colors`}>
                <Icon className={`w-6 h-6 text-primary`} />
            </div>
        </div>
    </div>
)

export default function DashboardHome() {
    const { role, user } = useAuth()
    const [stats, setStats] = useState({
        income: 0,
        appointmentsToday: 0,
        activeClients: 0,
        avgDaily: 0
    })
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        fetchStats()
    }, [role, user])

    const fetchStats = async () => {
        setLoading(true)
        try {
            const today = new Date()
            today.setHours(0, 0, 0, 0)
            const startOfDay = today.toISOString()
            today.setHours(23, 59, 59, 999)
            const endOfDay = today.toISOString()

            // 1. Appointments Today
            let appointmentsQuery = supabase
                .from('appointments')
                .select('*', { count: 'exact', head: true })
                .gte('start_time', startOfDay)
                .lte('start_time', endOfDay)

            if (role === 'barber') {
                appointmentsQuery = appointmentsQuery.eq('barber_id', user.id)
            }

            const { count: todayCount, error: todayError } = await appointmentsQuery
            if (todayError) console.error('Error fetching today stats:', todayError)

            // 2. Active Clients (solo para admin)
            let clientCount = 0
            if (role === 'admin') {
                const { count, error: clientError } = await supabase
                    .from('clients')
                    .select('*', { count: 'exact', head: true })

                if (clientError) console.error('Error fetching clients:', clientError)
                clientCount = count || 0
            }

            // 3. Income (Confirmed appointments joined with services)
            let incomeQuery = supabase
                .from('appointments')
                .select(`
                    status,
                    services (
                        price
                    )
                `)
                .eq('status', 'confirmed')

            if (role === 'barber') {
                incomeQuery = incomeQuery.eq('barber_id', user.id)
            }

            const { data: incomeData, error: incomeError } = await incomeQuery

            let totalIncome = 0
            if (!incomeError && incomeData) {
                totalIncome = incomeData.reduce((sum, appt) => {
                    return sum + (parseFloat(appt.services?.price) || 0)
                }, 0)
            } else {
                if (incomeError) console.error('Error fetching income:', incomeError)
            }

            setStats({
                income: totalIncome,
                appointmentsToday: todayCount || 0,
                activeClients: clientCount,
                avgDaily: 0
            })

        } catch (error) {
            console.error('Error fetching dashboard stats:', error)
        } finally {
            setLoading(false)
        }
    }

    return (
        <div>
            <div className="flex flex-col md:flex-row md:items-center justify-between mb-10">
                <div>
                    <h2 className="text-4xl font-bold text-white tracking-tight mb-2 font-display">
                        {role === 'admin' ? 'Resumen Global' : 'Mi Resumen'}
                    </h2>
                    <p className="text-text-muted/70 text-sm font-light">Bienvenido de nuevo, {user?.email}</p>
                </div>
                <button
                    onClick={fetchStats}
                    className="mt-4 md:mt-0 px-5 py-2.5 bg-surface-highlight border border-surface-border rounded-lg text-sm font-medium text-text-muted hover:border-primary/50 hover:text-primary transition-all duration-300"
                >
                    Actualizar Datos
                </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                <StatCard
                    title="Ingresos Totales"
                    value={`$${stats.income.toLocaleString()}`}
                    icon={DollarSign}
                    color="bg-primary text-primary"
                    loading={loading}
                />
                <StatCard
                    title="Citas Hoy"
                    value={stats.appointmentsToday}
                    icon={CalendarCheck}
                    color="bg-blue-500 text-blue-500"
                    loading={loading}
                />
                {role === 'admin' && (
                    <StatCard
                        title="Clientes Registrados"
                        value={stats.activeClients}
                        icon={Users}
                        color="bg-purple-500 text-purple-500"
                        loading={loading}
                    />
                )}
                <StatCard
                    title="Promedio Diario"
                    value="N/A"
                    icon={TrendingUp}
                    color="bg-green-500 text-green-500"
                    loading={loading}
                />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-surface border border-surface-border p-8 rounded-xl h-80 flex items-center justify-center text-text-muted/50 hover:border-primary/30 transition-all duration-300">
                    <div className="text-center">
                        <p className="text-sm font-medium mb-1">Gráfico de Ingresos</p>
                        <p className="text-xs opacity-60">Próximamente</p>
                    </div>
                </div>
                <div className="bg-surface border border-surface-border p-8 rounded-xl h-80 flex items-center justify-center text-text-muted/50 hover:border-primary/30 transition-all duration-300">
                    <div className="text-center">
                        <p className="text-sm font-medium mb-1">Actividad Reciente</p>
                        <p className="text-xs opacity-60">Próximamente</p>
                    </div>
                </div>
            </div>
        </div>
    )
}
