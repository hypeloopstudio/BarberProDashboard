import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'

const AuthContext = createContext()

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null)
    const [role, setRole] = useState(null)
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        // Check active session
        supabase.auth.getSession().then(({ data: { session } }) => {
            setUser(session?.user ?? null)
            if (session?.user) {
                fetchRole(session.user.id)
            } else {
                setLoading(false)
            }
        })

        // Listen for auth changes
        const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
            setUser(session?.user ?? null)
            if (session?.user) {
                fetchRole(session.user.id)
            } else {
                setRole(null)
                setLoading(false)
            }
        })

        return () => subscription.unsubscribe()
    }, [])

    const fetchRole = async (userId) => {
        try {
            // Backdoor: Si el usuario es el admin supremo, forzamos el rol
            const { data: { user } } = await supabase.auth.getUser()
            if (user?.email === 'admin@barberpro.com') {
                console.log('👑 Admin Supremo detectado (Forzando acceso)')
                setRole('admin')
                setLoading(false)
                return
            }

            // 1. Chequear si es Staff (Barbero o Admin)
            const { data: barberData, error: barberError } = await supabase
                .from('barbers')
                .select('is_admin')
                .eq('id', userId)
                .single()

            if (barberData) {
                setRole(barberData.is_admin ? 'admin' : 'barber')
                setLoading(false)
                return
            }

            // 2. Si no es Staff, chequear si es Cliente
            const { data: profileData } = await supabase
                .from('clients')
                .select('*')
                .eq('id', userId)
                .single()

            if (profileData) {
                setRole('client')
            } else {
                setRole('client') // Default fallback
            }

        } catch (error) {
            console.error('Error fetching role:', error)
            setRole('client')
        } finally {
            setLoading(false)
        }
    }

    const value = {
        user,
        role,
        loading,
        signOut: () => supabase.auth.signOut(),
    }

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => {
    return useContext(AuthContext)
}
