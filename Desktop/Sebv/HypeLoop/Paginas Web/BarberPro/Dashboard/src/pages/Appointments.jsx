import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'
import { 
    Calendar, Clock, ChevronLeft, ChevronRight, Settings, 
    Lock, Unlock, Plus, Loader2, CheckCircle2, XCircle,
    User, Scissors, DollarSign
} from 'lucide-react'
import { format, startOfWeek, endOfWeek, addWeeks, subWeeks, addDays, 
         isSameDay, isSameWeek, parseISO, getDay, addMinutes, startOfDay } from 'date-fns'
import { es } from 'date-fns/locale'
import clsx from 'clsx'

const DAYS_OF_WEEK = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']
const TIME_SLOTS = Array.from({ length: 24 }, (_, i) => {
    const hour = i + 9 // Empezar desde las 9:00 AM
    return hour < 24 ? `${hour.toString().padStart(2, '0')}:00` : null
}).filter(Boolean)

const statusColors = {
    pending: 'bg-yellow-500/20 border-yellow-500/40 text-yellow-500',
    confirmed: 'bg-green-500/20 border-green-500/40 text-green-500',
    canceled: 'bg-red-500/20 border-red-500/40 text-red-500',
}

const statusLabels = {
    pending: 'Pendiente',
    confirmed: 'Confirmada',
    canceled: 'Cancelada',
}

// Modal para configurar horarios
function ScheduleConfigModal({ schedules, onClose, onSave }) {
    const { user } = useAuth()
    const [daySchedules, setDaySchedules] = useState(() => {
        const defaultSchedule = Array.from({ length: 7 }, (_, i) => ({
            dayOfWeek: i,
            startTime: '09:00',
            endTime: '18:00',
            isAvailable: false
        }))
        
        schedules.forEach(s => {
            defaultSchedule[s.day_of_week] = {
                dayOfWeek: s.day_of_week,
                startTime: s.start_time.slice(0, 5),
                endTime: s.end_time.slice(0, 5),
                isAvailable: true
            }
        })
        
        return defaultSchedule
    })
    const [saving, setSaving] = useState(false)

    const dayNames = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']

    const handleDayToggle = (index) => {
        setDaySchedules(prev => prev.map((s, i) => 
            i === index ? { ...s, isAvailable: !s.isAvailable } : s
        ))
    }

    const handleTimeChange = (index, field, value) => {
        setDaySchedules(prev => prev.map((s, i) => 
            i === index ? { ...s, [field]: value } : s
        ))
    }

    const applyToAll = () => {
        const activeSchedule = daySchedules.find(s => s.isAvailable)
        if (activeSchedule) {
            setDaySchedules(prev => prev.map(s => ({
                ...s,
                startTime: activeSchedule.startTime,
                endTime: activeSchedule.endTime
            })))
        }
    }

    const handleSave = async () => {
        setSaving(true)
        try {
            // Eliminar horarios existentes
            await supabase
                .from('barber_schedules')
                .delete()
                .eq('barber_id', user.id)

            // Crear nuevos horarios
            const schedulesToInsert = daySchedules
                .filter(s => s.isAvailable)
                .map(s => ({
                    barber_id: user.id,
                    day_of_week: s.dayOfWeek,
                    start_time: `${s.startTime}:00`,
                    end_time: `${s.endTime}:00`,
                    is_available: true
                }))

            if (schedulesToInsert.length > 0) {
                const { error } = await supabase
                    .from('barber_schedules')
                    .insert(schedulesToInsert)

                if (error) throw error
            }

            await onSave()
        } catch (error) {
            console.error('Error saving schedules:', error)
            alert('Error al guardar los horarios')
        } finally {
            setSaving(false)
        }
    }

    return (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-surface border border-surface-border rounded-2xl max-w-2xl w-full p-6 space-y-6">
                <div className="flex items-center justify-between">
                    <h3 className="text-2xl font-bold text-white">Configuración de Horarios</h3>
                    <button
                        onClick={onClose}
                        className="p-2 hover:bg-surface-highlight rounded-lg transition-colors"
                    >
                        <XCircle className="w-5 h-5 text-text-muted" />
                    </button>
                </div>

                <div className="space-y-3">
                    {daySchedules.map((schedule, index) => (
                        <div key={index} className="flex items-center gap-4 p-3 bg-surface-highlight rounded-lg">
                            <label className="flex items-center gap-3 cursor-pointer flex-1">
                                <input
                                    type="checkbox"
                                    checked={schedule.isAvailable}
                                    onChange={() => handleDayToggle(index)}
                                    className="w-5 h-5 rounded border-surface-border text-primary focus:ring-primary"
                                />
                                <span className="text-white font-medium w-32">{dayNames[index]}</span>
                            </label>
                            
                            {schedule.isAvailable && (
                                <div className="flex items-center gap-2 flex-1">
                                    <input
                                        type="time"
                                        value={schedule.startTime}
                                        onChange={(e) => handleTimeChange(index, 'startTime', e.target.value)}
                                        className="px-3 py-2 bg-surface border border-surface-border rounded-lg text-white text-sm focus:outline-none focus:border-primary"
                                    />
                                    <span className="text-text-muted">-</span>
                                    <input
                                        type="time"
                                        value={schedule.endTime}
                                        onChange={(e) => handleTimeChange(index, 'endTime', e.target.value)}
                                        className="px-3 py-2 bg-surface border border-surface-border rounded-lg text-white text-sm focus:outline-none focus:border-primary"
                                    />
                                </div>
                            )}
                        </div>
                    ))}
                </div>

                <div className="flex items-center justify-between pt-4 border-t border-surface-border">
                    <button
                        onClick={applyToAll}
                        className="px-4 py-2 text-sm text-text-muted hover:text-primary transition-colors"
                    >
                        Aplicar horario a todos los días seleccionados
                    </button>
                    <div className="flex gap-2">
                        <button
                            onClick={onClose}
                            className="px-4 py-2 bg-surface-highlight border border-surface-border rounded-lg text-white text-sm font-medium hover:bg-surface-border transition-colors"
                        >
                            Cancelar
                        </button>
                        <button
                            onClick={handleSave}
                            disabled={saving}
                            className="px-4 py-2 bg-primary hover:bg-primary-hover text-white rounded-lg text-sm font-medium transition-all disabled:opacity-50 flex items-center gap-2"
                        >
                            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                            Guardar Horarios
                        </button>
                    </div>
                </div>
            </div>
        </div>
    )
}

export default function Appointments() {
    const { role, user } = useAuth()
    const [currentWeek, setCurrentWeek] = useState(new Date())
    const [appointments, setAppointments] = useState([])
    const [schedules, setSchedules] = useState([])
    const [blocks, setBlocks] = useState([])
    const [loading, setLoading] = useState(true)
    const [selectedAppointment, setSelectedAppointment] = useState(null)
    const [showScheduleModal, setShowScheduleModal] = useState(false)
    const [selectedSlots, setSelectedSlots] = useState([]) // [{date, timeSlot}, ...]
    const [showBlockModal, setShowBlockModal] = useState(false)

    const weekStart = startOfWeek(currentWeek, { weekStartsOn: 1 }) // Lunes
    const weekEnd = endOfWeek(currentWeek, { weekStartsOn: 1 }) // Domingo

    useEffect(() => {
        fetchAllData()
    }, [currentWeek, user])

    const fetchAllData = async () => {
        setLoading(true)
        try {
            await Promise.all([
                fetchAppointments(),
                fetchSchedules(),
                fetchBlocks()
            ])
        } catch (error) {
            console.error('Error fetching data:', error)
        } finally {
            setLoading(false)
        }
    }

    const fetchAppointments = async () => {
        try {
            let query = supabase
                .from('appointments')
                .select(`
                    id,
                    start_time,
                    status,
                    notes,
                    services:service_id (
                        id,
                        name,
                        price,
                        duration_minutes
                    ),
                    client:client_id (
                        id,
                        full_name,
                        email,
                        phone
                    )
                `)
                .gte('start_time', weekStart.toISOString())
                .lte('start_time', weekEnd.toISOString())
                .neq('status', 'canceled')
                .order('start_time', { ascending: true })

            if (role === 'barber') {
                query = query.eq('barber_id', user.id)
            }

            const { data, error } = await query
            if (error) throw error
            setAppointments(data || [])
        } catch (error) {
            console.error('Error fetching appointments:', error)
        }
    }

    const fetchSchedules = async () => {
        try {
            let query = supabase
                .from('barber_schedules')
                .select('*')
                .eq('is_available', true)
                .order('day_of_week', { ascending: true })

            if (role === 'barber') {
                query = query.eq('barber_id', user.id)
            }

            const { data, error } = await query
            if (error) throw error
            setSchedules(data || [])
        } catch (error) {
            console.error('Error fetching schedules:', error)
        }
    }

    const fetchBlocks = async () => {
        try {
            let query = supabase
                .from('schedule_blocks')
                .select('*')
                .gte('end_date', weekStart.toISOString().split('T')[0])
                .lte('start_date', weekEnd.toISOString().split('T')[0])

            if (role === 'barber') {
                query = query.eq('barber_id', user.id)
            }

            const { data, error } = await query
            if (error) throw error
            setBlocks(data || [])
        } catch (error) {
            console.error('Error fetching blocks:', error)
        }
    }

    const getAppointmentForSlot = (date, timeSlot) => {
        const slotDateTime = new Date(`${format(date, 'yyyy-MM-dd')} ${timeSlot}:00`)
        return appointments.find(appt => {
            const apptTime = new Date(appt.start_time)
            const apptEnd = addMinutes(apptTime, appt.services?.duration_minutes || 30)
            return apptTime <= slotDateTime && slotDateTime < apptEnd
        })
    }

    const isTimeBlocked = (date, timeSlot) => {
        const dateStr = format(date, 'yyyy-MM-dd')
        const dayOfWeek = getDay(date) === 0 ? 6 : getDay(date) - 1 // Convertir a 0-6 (Lun=0)

        // Verificar horario regular
        const schedule = schedules.find(s => s.day_of_week === dayOfWeek)
        if (!schedule) return true // Sin horario = bloqueado

        const slotTime = timeSlot // Formato "HH:MM"
        if (slotTime < schedule.start_time || slotTime >= schedule.end_time) {
            return true // Fuera del horario
        }

        // Verificar bloqueos - un slot está bloqueado si está dentro de un rango de bloqueo
        return blocks.some(block => {
            if (dateStr < block.start_date || dateStr > block.end_date) return false
            if (block.is_all_day) return true
            
            // Para bloqueos parciales, verificar que el slot esté dentro del rango
            const blockStartTime = block.start_time ? block.start_time.slice(0, 5) : null
            const blockEndTime = block.end_time ? block.end_time.slice(0, 5) : null
            
            if (!blockStartTime || !blockEndTime) return false
            
            // El slot está bloqueado si: start_time <= slotTime < end_time
            return slotTime >= blockStartTime && slotTime < blockEndTime
        })
    }

    const getBlockForSlot = (date, timeSlot) => {
        const dateStr = format(date, 'yyyy-MM-dd')
        const slotTime = timeSlot
        
        return blocks.find(block => {
            if (dateStr < block.start_date || dateStr > block.end_date) return false
            if (block.is_all_day) return true
            
            const blockStartTime = block.start_time ? block.start_time.slice(0, 5) : null
            const blockEndTime = block.end_time ? block.end_time.slice(0, 5) : null
            
            if (!blockStartTime || !blockEndTime) return false
            
            return slotTime >= blockStartTime && slotTime < blockEndTime
        })
    }

    const getSlotStatus = (date, timeSlot) => {
        const appointment = getAppointmentForSlot(date, timeSlot)
        if (appointment) {
            return {
                type: 'appointment',
                status: appointment.status,
                data: appointment
            }
        }
        if (isTimeBlocked(date, timeSlot)) {
            return { type: 'blocked' }
        }
        return { type: 'available' }
    }

    const getDaysOfWeek = () => {
        const days = []
        for (let i = 0; i < 7; i++) {
            days.push(addDays(weekStart, i))
        }
        return days
    }

    const navigateWeek = (direction) => {
        setCurrentWeek(prev => direction === 'next' 
            ? addWeeks(prev, 1) 
            : subWeeks(prev, 1))
    }

    const goToToday = () => {
        setCurrentWeek(new Date())
    }

    const toggleScheduleClosure = async (isClosed) => {
        const startDate = format(weekStart, 'yyyy-MM-dd')
        const endDate = format(weekEnd, 'yyyy-MM-dd')
        
        try {
            const { data, error } = await supabase.rpc('toggle_barber_schedule', {
                p_barber_id: user.id,
                p_start_date: startDate,
                p_end_date: endDate,
                p_is_closed: isClosed,
                p_reason: isClosed ? 'Agenda cerrada' : null
            })

            if (error) throw error
            await fetchBlocks()
        } catch (error) {
            console.error('Error toggling schedule:', error)
            alert('Error al cerrar/abrir la agenda')
        }
    }

    const isWeekClosed = () => {
        return blocks.some(block => 
            block.is_all_day && 
            block.block_type === 'closure' &&
            block.start_date <= format(weekEnd, 'yyyy-MM-dd') &&
            block.end_date >= format(weekStart, 'yyyy-MM-dd')
        )
    }

    const isSlotSelected = (date, timeSlot) => {
        return selectedSlots.some(slot => 
            format(slot.date, 'yyyy-MM-dd') === format(date, 'yyyy-MM-dd') && 
            slot.timeSlot === timeSlot
        )
    }

    const handleSlotClick = (e, date, timeSlot) => {
        // No permitir seleccionar si hay una cita
        if (getAppointmentForSlot(date, timeSlot)) return

        e.preventDefault()
        e.stopPropagation()

        const slotKey = `${format(date, 'yyyy-MM-dd')}-${timeSlot}`

        // Si mantiene Ctrl/Cmd, selección múltiple
        if (e.ctrlKey || e.metaKey) {
            setSelectedSlots(prev => {
                const exists = prev.some(slot => 
                    `${format(slot.date, 'yyyy-MM-dd')}-${slot.timeSlot}` === slotKey
                )
                if (exists) {
                    return prev.filter(slot => 
                        `${format(slot.date, 'yyyy-MM-dd')}-${slot.timeSlot}` !== slotKey
                    )
                } else {
                    return [...prev, { date, timeSlot }]
                }
            })
        } else {
            // Click simple: seleccionar/deseleccionar uno solo
            const exists = selectedSlots.some(slot => 
                `${format(slot.date, 'yyyy-MM-dd')}-${slot.timeSlot}` === slotKey
            )
            setSelectedSlots(exists ? [] : [{ date, timeSlot }])
        }
    }

    const createTimeBlocks = async () => {
        if (selectedSlots.length === 0) {
            alert('Selecciona al menos un horario para bloquear')
            return
        }

        try {
            // Separar slots bloqueados (para desbloquear) y disponibles (para bloquear)
            const slotsToBlock = []
            const slotsToUnblock = []

            selectedSlots.forEach(slot => {
                const block = getBlockForSlot(slot.date, slot.timeSlot)
                if (block && block.block_type === 'break') {
                    slotsToUnblock.push({ slot, block })
                } else {
                    slotsToBlock.push(slot)
                }
            })

            // Desbloquear slots si hay alguno
            if (slotsToUnblock.length > 0) {
                const blockIdsToDelete = [...new Set(slotsToUnblock.map(({ block }) => block.id))]
                const { error: deleteError } = await supabase
                    .from('schedule_blocks')
                    .delete()
                    .in('id', blockIdsToDelete)

                if (deleteError) throw deleteError
            }

            // Bloquear nuevos slots
            if (slotsToBlock.length > 0) {
                // Agrupar slots por fecha
                const blocksByDate = {}
                slotsToBlock.forEach(slot => {
                    const dateStr = format(slot.date, 'yyyy-MM-dd')
                    if (!blocksByDate[dateStr]) {
                        blocksByDate[dateStr] = []
                    }
                    blocksByDate[dateStr].push(slot.timeSlot)
                })

                // Crear bloqueos para cada fecha
                const blocksToInsert = []
                Object.entries(blocksByDate).forEach(([dateStr, timeSlots]) => {
                    // Ordenar horas
                    timeSlots.sort()
                    
                    // Agrupar horas consecutivas
                    let startTime = timeSlots[0]
                    let endTime = timeSlots[0]

                    for (let i = 1; i < timeSlots.length; i++) {
                        const currentSlot = timeSlots[i]
                        const prevHour = parseInt(endTime.split(':')[0])
                        const currentHour = parseInt(currentSlot.split(':')[0])
                        
                        // Si son consecutivas (ej: 12:00 y 13:00), extender el rango
                        if (currentHour === prevHour + 1) {
                            endTime = currentSlot
                        } else {
                            // Crear bloqueo para el rango anterior
                            // Bloquear desde startTime hasta la hora siguiente (endTime + 1h)
                            const endHour = parseInt(endTime.split(':')[0]) + 1
                            blocksToInsert.push({
                                barber_id: user.id,
                                start_date: dateStr,
                                end_date: dateStr,
                                start_time: `${startTime}:00`,
                                end_time: `${endHour.toString().padStart(2, '0')}:00:00`,
                                is_all_day: false,
                                block_type: 'break',
                                reason: 'Horario bloqueado manualmente'
                            })
                            
                            // Iniciar nuevo rango
                            startTime = currentSlot
                            endTime = currentSlot
                        }
                    }
                    
                    // Agregar el último rango - bloquear desde startTime hasta la hora siguiente
                    const endHour = parseInt(endTime.split(':')[0]) + 1
                    blocksToInsert.push({
                        barber_id: user.id,
                        start_date: dateStr,
                        end_date: dateStr,
                        start_time: `${startTime}:00`,
                        end_time: `${endHour.toString().padStart(2, '0')}:00:00`,
                        is_all_day: false,
                        block_type: 'break',
                        reason: 'Horario bloqueado manualmente'
                    })
                })

                // Insertar bloqueos
                const { error: insertError } = await supabase
                    .from('schedule_blocks')
                    .insert(blocksToInsert)

                if (insertError) throw insertError
            }

            const blockedCount = slotsToBlock.length
            const unblockedCount = slotsToUnblock.length
            // Limpiar selección y refrescar
            setSelectedSlots([])
            await fetchBlocks()
            
            let message = ''
            if (blockedCount > 0 && unblockedCount > 0) {
                message = `Se bloquearon ${blockedCount} horarios y se desbloquearon ${unblockedCount} horarios`
            } else if (blockedCount > 0) {
                message = `Se bloquearon ${blockedCount} horarios exitosamente`
            } else if (unblockedCount > 0) {
                message = `Se desbloquearon ${unblockedCount} horarios exitosamente`
            }
            
            if (message) alert(message)
        } catch (error) {
            console.error('Error managing blocks:', error)
            alert('Error al gestionar los horarios')
        }
    }

    const clearSelection = () => {
        setSelectedSlots([])
    }

    const days = getDaysOfWeek()

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h2 className="text-4xl font-bold text-white tracking-tight mb-2 font-display">
                        Gestión de Citas
                    </h2>
                    <p className="text-text-muted/70 text-sm font-light">
                        {role === 'barber' ? 'Tu calendario personal' : 'Administración global del calendario'}
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    {selectedSlots.length > 0 && (
                        <>
                            <button
                                onClick={createTimeBlocks}
                                className="px-4 py-2 bg-primary hover:bg-primary-hover text-white rounded-lg text-sm font-medium transition-all duration-300 flex items-center gap-2"
                            >
                                {selectedSlots.some(slot => getBlockForSlot(slot.date, slot.timeSlot)) ? (
                                    <>
                                        <Unlock className="w-4 h-4" />
                                        Desbloquear {selectedSlots.length} {selectedSlots.length === 1 ? 'horario' : 'horarios'}
                                    </>
                                ) : (
                                    <>
                                        <Lock className="w-4 h-4" />
                                        Bloquear {selectedSlots.length} {selectedSlots.length === 1 ? 'horario' : 'horarios'}
                                    </>
                                )}
                            </button>
                            <button
                                onClick={clearSelection}
                                className="px-4 py-2 bg-surface-highlight border border-surface-border rounded-lg text-sm font-medium text-text-muted hover:border-primary/50 hover:text-primary transition-all duration-300"
                            >
                                Cancelar
                            </button>
                        </>
                    )}
                    <button
                        onClick={() => setShowScheduleModal(true)}
                        className="px-4 py-2 bg-surface-highlight border border-surface-border rounded-lg text-sm font-medium text-text-muted hover:border-primary/50 hover:text-primary transition-all duration-300 flex items-center gap-2"
                    >
                        <Settings className="w-4 h-4" />
                        Horarios
                    </button>
                    <button
                        onClick={() => toggleScheduleClosure(!isWeekClosed())}
                        className={clsx(
                            "px-4 py-2 border rounded-lg text-sm font-medium transition-all duration-300 flex items-center gap-2",
                            isWeekClosed()
                                ? "bg-red-500/10 border-red-500/30 text-red-500 hover:bg-red-500/20"
                                : "bg-surface-highlight border-surface-border text-text-muted hover:border-primary/50 hover:text-primary"
                        )}
                    >
                        {isWeekClosed() ? (
                            <>
                                <Unlock className="w-4 h-4" />
                                Abrir Agenda
                            </>
                        ) : (
                            <>
                                <Lock className="w-4 h-4" />
                                Cerrar Agenda
                            </>
                        )}
                    </button>
                </div>
            </div>

            {/* Navigation */}
            <div className="bg-surface border border-surface-border rounded-xl p-4 flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <button
                        onClick={() => navigateWeek('prev')}
                        className="p-2 hover:bg-surface-highlight rounded-lg transition-colors"
                    >
                        <ChevronLeft className="w-5 h-5 text-text-muted" />
                    </button>
                    <button
                        onClick={() => navigateWeek('next')}
                        className="p-2 hover:bg-surface-highlight rounded-lg transition-colors"
                    >
                        <ChevronRight className="w-5 h-5 text-text-muted" />
                    </button>
                    <button
                        onClick={goToToday}
                        className="px-4 py-2 bg-primary/10 border border-primary/30 text-primary rounded-lg text-sm font-medium hover:bg-primary/20 transition-all"
                    >
                        Hoy
                    </button>
                </div>

                <div className="text-center">
                    <p className="text-white font-medium">
                        {format(weekStart, "d 'de' MMMM", { locale: es })} - {format(weekEnd, "d 'de' MMMM, yyyy", { locale: es })}
                    </p>
                    <p className="text-text-muted/70 text-xs mt-1">
                        Semana del {format(weekStart, 'd MMM', { locale: es })}
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        onClick={fetchAllData}
                        className="p-2 hover:bg-surface-highlight rounded-lg transition-colors"
                    >
                        <Loader2 className={clsx("w-5 h-5 text-text-muted", loading && "animate-spin")} />
                    </button>
                </div>
            </div>

            {/* Selection Info */}
            {selectedSlots.length > 0 && (
                <div className="bg-primary/10 border border-primary/30 rounded-xl p-3 flex items-center justify-between">
                    <p className="text-primary text-sm font-medium">
                        {selectedSlots.length} {selectedSlots.length === 1 ? 'horario seleccionado' : 'horarios seleccionados'}
                    </p>
                    <p className="text-text-muted/70 text-xs">
                        Presiona Ctrl/Cmd + Click para seleccionar múltiples horarios
                    </p>
                </div>
            )}

            {/* Calendar Grid */}
            {loading ? (
                <div className="flex justify-center py-20">
                    <Loader2 className="w-8 h-8 animate-spin text-primary" />
                </div>
            ) : (
                <div className="bg-surface border border-surface-border rounded-xl overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead>
                                <tr className="bg-surface-highlight border-b border-surface-border">
                                    <th className="w-20 p-3 text-left text-xs font-medium text-text-muted uppercase tracking-wider">
                                        Hora
                                    </th>
                                    {days.map((day, idx) => (
                                        <th key={idx} className="min-w-[140px] p-3 text-center">
                                            <div className="flex flex-col gap-1">
                                                <span className="text-xs font-medium text-text-muted uppercase tracking-wider">
                                                    {DAYS_OF_WEEK[idx]}
                                                </span>
                                                <span className={clsx(
                                                    "text-lg font-bold",
                                                    isSameDay(day, new Date()) 
                                                        ? "text-primary" 
                                                        : "text-white"
                                                )}>
                                                    {format(day, 'd')}
                                                </span>
                                            </div>
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {TIME_SLOTS.map((timeSlot, timeIdx) => (
                                    <tr key={timeIdx} className="border-b border-surface-border hover:bg-surface-highlight/30 transition-colors">
                                        <td className="p-3 text-xs font-medium text-text-muted/70 text-right">
                                            {timeSlot}
                                        </td>
                                        {days.map((day, dayIdx) => {
                                            const slotStatus = getSlotStatus(day, timeSlot)
                                            return (
                                                <td
                                                    key={dayIdx}
                                                    className="p-1 min-h-[60px]"
                                                >
                                                    {slotStatus.type === 'appointment' ? (
                                                        <button
                                                            onClick={() => setSelectedAppointment(slotStatus.data)}
                                                            className={clsx(
                                                                "w-full p-2 rounded-lg border text-left transition-all hover:scale-105",
                                                                slotStatus.status === 'confirmed' 
                                                                    ? "bg-green-500/20 border-green-500/40" 
                                                                    : "bg-yellow-500/20 border-yellow-500/40"
                                                            )}
                                                        >
                                                            <div className="flex items-start gap-2">
                                                                <CheckCircle2 className={clsx(
                                                                    "w-3 h-3 mt-0.5 flex-shrink-0",
                                                                    slotStatus.status === 'confirmed' ? "text-green-500" : "text-yellow-500"
                                                                )} />
                                                                <div className="flex-1 min-w-0">
                                                                    <p className="text-xs font-semibold text-white truncate">
                                                                        {slotStatus.data.client?.full_name || 'Cliente'}
                                                                    </p>
                                                                    <p className="text-xs text-text-muted/70 truncate">
                                                                        {slotStatus.data.services?.name || 'Servicio'}
                                                                    </p>
                                                                    <p className="text-xs text-primary mt-0.5">
                                                                        {timeSlot}
                                                                    </p>
                                                                </div>
                                                            </div>
                                                        </button>
                                                    ) : slotStatus.type === 'blocked' ? (
                                                        <button
                                                            onClick={(e) => handleSlotClick(e, day, timeSlot)}
                                                            className={clsx(
                                                                "w-full h-12 rounded-lg transition-all flex items-center justify-center",
                                                                isSlotSelected(day, timeSlot)
                                                                    ? "bg-primary/30 border-2 border-primary"
                                                                    : "bg-surface-dark/50 border border-surface-border hover:bg-surface-dark/70"
                                                            )}
                                                        >
                                                            <Lock className={clsx(
                                                                "w-3 h-3",
                                                                isSlotSelected(day, timeSlot) ? "text-primary" : "text-text-muted/30"
                                                            )} />
                                                        </button>
                                                    ) : (
                                                        <button
                                                            onClick={(e) => handleSlotClick(e, day, timeSlot)}
                                                            className={clsx(
                                                                "w-full h-12 border rounded-lg transition-all group flex items-center justify-center",
                                                                isSlotSelected(day, timeSlot)
                                                                    ? "bg-primary/20 border-2 border-primary"
                                                                    : "border-dashed border-surface-border/30 hover:border-primary/30 hover:bg-primary/5"
                                                            )}
                                                        >
                                                            <Plus className={clsx(
                                                                "w-4 h-4 transition-opacity",
                                                                isSlotSelected(day, timeSlot)
                                                                    ? "text-primary opacity-100"
                                                                    : "text-text-muted/30 opacity-0 group-hover:opacity-100"
                                                            )} />
                                                        </button>
                                                    )}
                                                </td>
                                            )
                                        })}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Appointment Detail Modal */}
            {selectedAppointment && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-surface border border-surface-border rounded-2xl max-w-md w-full p-6 space-y-4">
                        <div className="flex items-center justify-between">
                            <h3 className="text-xl font-bold text-white">Detalles de la Cita</h3>
                            <button
                                onClick={() => setSelectedAppointment(null)}
                                className="p-2 hover:bg-surface-highlight rounded-lg transition-colors"
                            >
                                <XCircle className="w-5 h-5 text-text-muted" />
                            </button>
                        </div>

                        <div className="space-y-3">
                            <div className="flex items-center gap-3 p-3 bg-surface-highlight rounded-lg">
                                <User className="w-5 h-5 text-primary" />
                                <div>
                                    <p className="text-sm text-text-muted">Cliente</p>
                                    <p className="text-white font-medium">{selectedAppointment.client?.full_name}</p>
                                    <p className="text-xs text-text-muted/70">{selectedAppointment.client?.email}</p>
                                </div>
                            </div>

                            <div className="flex items-center gap-3 p-3 bg-surface-highlight rounded-lg">
                                <Clock className="w-5 h-5 text-primary" />
                                <div>
                                    <p className="text-sm text-text-muted">Fecha y Hora</p>
                                    <p className="text-white font-medium">
                                        {format(new Date(selectedAppointment.start_time), "d 'de' MMMM, yyyy 'a las' h:mm a", { locale: es })}
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-3 p-3 bg-surface-highlight rounded-lg">
                                <Scissors className="w-5 h-5 text-primary" />
                                <div>
                                    <p className="text-sm text-text-muted">Servicio</p>
                                    <p className="text-white font-medium">{selectedAppointment.services?.name}</p>
                                    <p className="text-xs text-text-muted/70">
                                        {selectedAppointment.services?.duration_minutes} min • ${selectedAppointment.services?.price}
                                    </p>
                                </div>
                            </div>

                            <div className="p-3 bg-surface-highlight rounded-lg">
                                <p className="text-sm text-text-muted mb-2">Estado</p>
                                <span className={clsx(
                                    "px-3 py-1 rounded-full text-xs font-medium border flex items-center gap-2 w-fit",
                                    statusColors[selectedAppointment.status]
                                )}>
                                    <span className={clsx(
                                        "w-2 h-2 rounded-full",
                                        selectedAppointment.status === 'confirmed' ? "bg-green-500" :
                                        selectedAppointment.status === 'canceled' ? "bg-red-500" : "bg-yellow-500"
                                    )} />
                                    {statusLabels[selectedAppointment.status]}
                                </span>
                            </div>
                        </div>

                        <div className="flex gap-2 pt-4 border-t border-surface-border">
                            <button
                                onClick={() => {
                                    updateAppointmentStatus(selectedAppointment.id, 'confirmed')
                                    setSelectedAppointment(null)
                                }}
                                disabled={selectedAppointment.status === 'confirmed'}
                                className={clsx(
                                    "flex-1 px-4 py-2 rounded-lg font-medium transition-all",
                                    selectedAppointment.status === 'confirmed'
                                        ? "bg-green-500/20 border border-green-500/30 text-green-500 cursor-not-allowed"
                                        : "bg-green-500 hover:bg-green-600 text-white"
                                )}
                            >
                                Confirmar
                            </button>
                            <button
                                onClick={() => {
                                    updateAppointmentStatus(selectedAppointment.id, 'canceled')
                                    setSelectedAppointment(null)
                                }}
                                className="flex-1 px-4 py-2 bg-red-500/10 border border-red-500/30 text-red-500 rounded-lg font-medium hover:bg-red-500/20 transition-all"
                            >
                                Cancelar
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Schedule Configuration Modal */}
            {showScheduleModal && (
                <ScheduleConfigModal
                    schedules={schedules}
                    onClose={() => setShowScheduleModal(false)}
                    onSave={async () => {
                        await fetchSchedules()
                        setShowScheduleModal(false)
                    }}
                />
            )}
        </div>
    )

    async function updateAppointmentStatus(id, newStatus) {
        try {
            const { error } = await supabase
                .from('appointments')
                .update({ status: newStatus })
                .eq('id', id)

            if (error) throw error
            await fetchAppointments()
        } catch (error) {
            console.error('Error updating status:', error)
            alert('Error al actualizar el estado')
        }
    }
}
