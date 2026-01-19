import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'
import { Plus, Edit2, Trash2, Clock, DollarSign, Loader2 } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'

export default function Services() {
    const { role, user } = useAuth()
    const [services, setServices] = useState([])
    const [loading, setLoading] = useState(true)
    const [isModalOpen, setIsModalOpen] = useState(false)

    const [formData, setFormData] = useState({
        id: null,
        name: '',
        price: '',
        duration_minutes: '30'
    })

    useEffect(() => {
        fetchServices()
    }, [role, user])

    const fetchServices = async () => {
        setLoading(true)
        try {
            let query = supabase.from('services').select('*').order('name')

            if (role === 'barber') {
                query = query.eq('barber_id', user.id)
            }

            const { data, error } = await query
            if (error) throw error
            setServices(data || [])
        } catch (error) {
            console.error('Error fetching services:', error)
        } finally {
            setLoading(false)
        }
    }

    const handleSave = async (e) => {
        e.preventDefault()
        try {
            if (!user) return

            const payload = {
                name: formData.name,
                price: parseFloat(formData.price),
                duration_minutes: parseInt(formData.duration_minutes),
                barber_id: user.id
            }

            let error
            if (formData.id) {
                const { error: err } = await supabase
                    .from('services')
                    .update(payload)
                    .eq('id', formData.id)
                error = err
            } else {
                const { error: err } = await supabase
                    .from('services')
                    .insert([payload])
                error = err
            }

            if (error) throw error

            setIsModalOpen(false)
            setFormData({ id: null, name: '', price: '', duration_minutes: '30' })
            fetchServices()
        } catch (error) {
            console.error('Error saving service:', error)
            alert('Error al guardar el servicio')
        }
    }

    const handleDelete = async (id) => {
        if (!confirm('¿Estás seguro de eliminar este servicio?')) return
        try {
            const { error } = await supabase.from('services').delete().eq('id', id)
            if (error) throw error
            fetchServices()
        } catch (error) {
            console.error('Error deleting service:', error)
        }
    }

    const openModal = (service = null) => {
        if (service) {
            setFormData({
                id: service.id,
                name: service.name,
                price: service.price,
                duration_minutes: service.duration_minutes
            })
        } else {
            setFormData({ id: null, name: '', price: '', duration_minutes: '30' })
        }
        setIsModalOpen(true)
    }

    return (
        <div>
            <div className="flex flex-col md:flex-row items-center justify-between mb-8 gap-4">
                <div>
                    <h2 className="text-2xl font-bold text-text-main">Mis Servicios</h2>
                    <p className="text-text-muted text-sm mt-1">Administra tu catálogo de precios y tiempos.</p>
                </div>

                {role === 'barber' && (
                    <button
                        onClick={() => openModal()}
                        className="flex items-center gap-2 bg-primary text-white px-4 py-2 rounded-lg font-medium hover:bg-primary-hover transition-colors shadow-lg shadow-primary/20"
                    >
                        <Plus className="w-5 h-5" />
                        Nuevo Servicio
                    </button>
                )}
            </div>

            {loading ? (
                <div className="flex justify-center p-12"><Loader2 className="animate-spin text-primary" /></div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {services.map((service) => (
                        <div key={service.id} className="bg-surface border border-surface-border p-6 rounded-2xl group hover:border-primary/50 transition-all">
                            <div className="flex justify-between items-start mb-4">
                                <h3 className="text-lg font-bold text-text-main">{service.name}</h3>
                                {role === 'barber' && (
                                    <div className="opacity-0 group-hover:opacity-100 transition-opacity flex gap-2">
                                        <button onClick={() => openModal(service)} className="p-1.5 text-text-muted hover:text-primary hover:bg-primary/10 rounded-lg">
                                            <Edit2 className="w-4 h-4" />
                                        </button>
                                        <button onClick={() => handleDelete(service.id)} className="p-1.5 text-text-muted hover:text-red-500 hover:bg-red-500/10 rounded-lg">
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                )}
                            </div>

                            <div className="flex items-center gap-6 text-text-muted">
                                <div className="flex items-center gap-2">
                                    <DollarSign className="w-4 h-4 text-primary" />
                                    <span className="text-xl font-semibold text-text-main">{service.price}</span>
                                </div>
                                <div className="flex items-center gap-2 text-sm bg-surface-highlight px-3 py-1 rounded-full">
                                    <Clock className="w-3 h-3" />
                                    <span>{service.duration_minutes} min</span>
                                </div>
                            </div>
                        </div>
                    ))}

                    {services.length === 0 && role === 'barber' && (
                        <button
                            onClick={() => openModal()}
                            className="border-2 border-dashed border-surface-border rounded-2xl p-6 flex flex-col items-center justify-center text-text-muted hover:border-primary hover:text-primary transition-colors min-h-[160px]"
                        >
                            <Plus className="w-8 h-8 mb-2 opacity-50" />
                            <span className="font-medium">Agregar Primer Servicio</span>
                        </button>
                    )}
                </div>
            )}

            {/* Modal */}
            <AnimatePresence>
                {isModalOpen && role === 'barber' && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                        <motion.div
                            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                            onClick={() => setIsModalOpen(false)}
                        />
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
                            className="bg-surface w-full max-w-md rounded-2xl p-6 relative z-10 border border-surface-border shadow-2xl"
                        >
                            <h3 className="text-xl font-bold text-text-main mb-6">
                                {formData.id ? 'Editar Servicio' : 'Nuevo Servicio'}
                            </h3>

                            <form onSubmit={handleSave} className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-text-muted mb-1">Nombre</label>
                                    <input
                                        type="text"
                                        required
                                        value={formData.name}
                                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                        className="w-full bg-surface-highlight border border-surface-border rounded-lg p-3 text-text-main focus:border-primary focus:outline-none"
                                        placeholder="e.g. Corte Clásico"
                                    />
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-text-muted mb-1">Precio ($)</label>
                                        <input
                                            type="number"
                                            required
                                            min="0"
                                            step="0.01"
                                            value={formData.price}
                                            onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                                            className="w-full bg-surface-highlight border border-surface-border rounded-lg p-3 text-text-main focus:border-primary focus:outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-text-muted mb-1">Duración (min)</label>
                                        <input
                                            type="number"
                                            required
                                            min="5"
                                            step="5"
                                            value={formData.duration_minutes}
                                            onChange={(e) => setFormData({ ...formData, duration_minutes: e.target.value })}
                                            className="w-full bg-surface-highlight border border-surface-border rounded-lg p-3 text-text-main focus:border-primary focus:outline-none"
                                        />
                                    </div>
                                </div>

                                <div className="flex justify-end gap-3 mt-6">
                                    <button
                                        type="button"
                                        onClick={() => setIsModalOpen(false)}
                                        className="px-4 py-2 text-text-muted hover:text-text-main transition-colors font-medium"
                                    >
                                        Cancelar
                                    </button>
                                    <button
                                        type="submit"
                                        className="bg-primary hover:bg-primary-hover text-white px-6 py-2 rounded-lg font-bold shadow-lg shadow-primary/20 transition-all"
                                    >
                                        Guardar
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
