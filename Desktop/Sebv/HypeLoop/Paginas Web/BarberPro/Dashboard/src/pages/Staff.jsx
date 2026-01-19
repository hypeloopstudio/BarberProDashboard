import { useEffect, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'
import { Shield, UserPlus, Trash2, Mail, Key, Loader2, CheckCircle } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'

export default function Staff() {
    const { user } = useAuth()
    const [barbers, setBarbers] = useState([])
    const [loading, setLoading] = useState(true)
    const [isModalOpen, setIsModalOpen] = useState(false)

    const [formData, setFormData] = useState({
        email: '',
        password: '',
        full_name: '',
        specialty: '',
        is_admin: false
    })
    const [creating, setCreating] = useState(false)

    useEffect(() => {
        fetchBarbers()
    }, [])

    const fetchBarbers = async () => {
        try {
            const { data, error } = await supabase
                .from('barbers')
                .select('*')
                .order('created_at', { ascending: false })

            if (error) throw error
            setBarbers(data || [])
        } catch (error) {
            console.error('Error fetching staff:', error)
        } finally {
            setLoading(false)
        }
    }

    const handleCreateBarber = async (e) => {
        e.preventDefault()
        setCreating(true)

        try {
            const tempClient = createClient(
                import.meta.env.VITE_SUPABASE_URL,
                import.meta.env.VITE_SUPABASE_ANON_KEY,
                { auth: { persistSession: false } }
            )

            const { data: authData, error: authError } = await tempClient.auth.signUp({
                email: formData.email,
                password: formData.password,
                options: {
                    data: {
                        role: formData.is_admin ? 'admin' : 'barber',
                        full_name: formData.full_name
                    },
                    emailRedirectTo: undefined
                }
            })

            if (authError) throw authError
            if (!authData.user || !authData.user.id) {
                throw new Error("No se pudo crear el usuario en Auth. Verifica que la confirmación de email esté deshabilitada o que el trigger de auto-confirmación esté activo.")
            }

            const newUserId = authData.user.id

            if (!authData.user.email_confirmed_at) {
                await new Promise(resolve => setTimeout(resolve, 300))
            }

            const { error: dbError } = await supabase
                .from('barbers')
                .insert([{
                    id: newUserId,
                    email: formData.email,
                    full_name: formData.full_name,
                    specialty: formData.specialty,
                    is_admin: formData.is_admin,
                    is_active: true,
                    photo_url: 'https://images.unsplash.com/photo-1580518337843-f959e992563b?ixlib=rb-4.0.3'
                }])

            if (dbError) throw dbError

            alert(`Barbero ${formData.full_name} creado correctamente.`)
            setIsModalOpen(false)
            setFormData({ email: '', password: '', full_name: '', specialty: '', is_admin: false })
            fetchBarbers()

        } catch (error) {
            console.error('Error creating barber:', error)
            alert('Error: ' + error.message)
        } finally {
            setCreating(false)
        }
    }

    const handleDelete = async (id) => {
        if (!confirm('¿Eliminar a este barbero del equipo? (Esto no borra su cuenta de login, solo su ficha)')) return
        try {
            const { error } = await supabase.from('barbers').delete().eq('id', id)
            if (error) throw error
            fetchBarbers()
        } catch (error) {
            alert('Error al eliminar')
        }
    }

    return (
        <div>
            <div className="flex flex-col md:flex-row items-center justify-between mb-8 gap-4">
                <div>
                    <h2 className="text-2xl font-bold text-text-main">Equipo y Accesos</h2>
                    <p className="text-text-muted text-sm mt-1">Gestiona barberos y administradores.</p>
                </div>

                <button
                    onClick={() => setIsModalOpen(true)}
                    className="flex items-center gap-2 bg-primary text-white px-4 py-2 rounded-lg font-medium hover:bg-primary-hover transition-colors shadow-lg shadow-primary/20"
                >
                    <UserPlus className="w-5 h-5" />
                    Registrar Personal
                </button>
            </div>

            {loading ? (
                <div className="flex justify-center p-12"><Loader2 className="animate-spin text-primary" /></div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {barbers.map((barber) => (
                        <div key={barber.id} className="bg-surface border border-surface-border p-6 rounded-2xl relative overflow-hidden group">
                            {barber.is_admin && (
                                <div className="absolute top-0 right-0 bg-primary/20 text-primary px-3 py-1 rounded-bl-xl text-xs font-bold flex items-center gap-1">
                                    <Shield className="w-3 h-3" /> ADMIN
                                </div>
                            )}

                            <div className="flex items-center gap-4 mb-4">
                                <div className="w-12 h-12 rounded-full bg-surface-highlight flex items-center justify-center overflow-hidden border border-surface-border">
                                    {barber.photo_url ? (
                                        <img src={barber.photo_url} alt={barber.full_name} className="w-full h-full object-cover" />
                                    ) : (
                                        <span className="text-xl font-bold text-text-muted">{barber.full_name?.[0]}</span>
                                    )}
                                </div>
                                <div>
                                    <h3 className="font-bold text-text-main">{barber.full_name}</h3>
                                    <p className="text-xs text-text-muted">{barber.specialty || 'General'}</p>
                                </div>
                            </div>

                            <div className="space-y-2 text-sm text-text-muted mb-4">
                                <div className="flex items-center gap-2">
                                    <Mail className="w-3.5 h-3.5 opacity-50" />
                                    <span>{barber.email || 'Sin email visible'}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <CheckCircle className={`w-3.5 h-3.5 ${barber.is_active ? 'text-green-500' : 'text-red-500'}`} />
                                    <span>{barber.is_active ? 'Activo' : 'Inactivo'}</span>
                                </div>
                            </div>

                            <button
                                onClick={() => handleDelete(barber.id)}
                                className="w-full py-2 flex items-center justify-center gap-2 text-red-400 hover:bg-red-500/10 rounded-lg transition-colors text-sm font-medium"
                            >
                                <Trash2 className="w-4 h-4" /> Eliminar
                            </button>
                        </div>
                    ))}
                </div>
            )}

            {/* Modal */}
            <AnimatePresence>
                {isModalOpen && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                        <motion.div
                            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                            onClick={() => setIsModalOpen(false)}
                        />
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
                            className="bg-surface w-full max-w-lg rounded-2xl p-8 relative z-10 border border-surface-border shadow-2xl"
                        >
                            <h3 className="text-2xl font-bold text-text-main mb-6">Registrar Nuevo Miembro</h3>

                            <form onSubmit={handleCreateBarber} className="space-y-4">
                                <div className="space-y-2">
                                    <label className="text-sm font-medium text-text-muted">Nombre Completo</label>
                                    <input required type="text" value={formData.full_name} onChange={e => setFormData({ ...formData, full_name: e.target.value })}
                                        className="w-full bg-surface-highlight border border-surface-border rounded-lg p-3 text-text-main focus:border-primary focus:outline-none" />
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <label className="text-sm font-medium text-text-muted">Email (Login)</label>
                                        <input required type="email" value={formData.email} onChange={e => setFormData({ ...formData, email: e.target.value })}
                                            className="w-full bg-surface-highlight border border-surface-border rounded-lg p-3 text-text-main focus:border-primary focus:outline-none" />
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-sm font-medium text-text-muted">Contraseña</label>
                                        <div className="relative">
                                            <Key className="absolute left-3 top-3 w-4 h-4 text-text-muted" />
                                            <input required type="password" value={formData.password} onChange={e => setFormData({ ...formData, password: e.target.value })}
                                                className="w-full bg-surface-highlight border border-surface-border rounded-lg pl-9 p-3 text-text-main focus:border-primary focus:outline-none" />
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <label className="text-sm font-medium text-text-muted">Especialidad</label>
                                    <input type="text" value={formData.specialty} onChange={e => setFormData({ ...formData, specialty: e.target.value })}
                                        placeholder="ej. Barbas, Cortes Clásicos..."
                                        className="w-full bg-surface-highlight border border-surface-border rounded-lg p-3 text-text-main focus:border-primary focus:outline-none" />
                                </div>

                                <div className="flex items-center gap-3 p-4 bg-surface-highlight rounded-lg border border-surface-border cursor-pointer" onClick={() => setFormData({ ...formData, is_admin: !formData.is_admin })}>
                                    <div className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${formData.is_admin ? 'bg-primary border-primary' : 'border-text-muted'}`}>
                                        {formData.is_admin && <CheckCircle className="w-3.5 h-3.5 text-white" />}
                                    </div>
                                    <div>
                                        <span className="block text-sm font-medium text-text-main">Otorgar Permisos de Administrador</span>
                                        <span className="block text-xs text-text-muted">Podrá acceder a este panel y gestionar usuarios.</span>
                                    </div>
                                </div>

                                <div className="flex justify-end gap-3 mt-8">
                                    <button type="button" onClick={() => setIsModalOpen(false)} className="px-5 py-2.5 text-text-muted hover:text-text-main transition-colors font-medium">Cancelar</button>
                                    <button disabled={creating} type="submit" className="bg-primary hover:bg-primary-hover text-white px-6 py-2.5 rounded-lg font-bold shadow-lg shadow-primary/20 transition-all flex items-center gap-2">
                                        {creating && <Loader2 className="w-4 h-4 animate-spin" />}
                                        {creating ? 'Registrando...' : 'Confirmar Registro'}
                                    </button>
                                </div>
                            </form>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    )
}
