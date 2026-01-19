import { Settings, Loader2 } from 'lucide-react'

export default function LandingConfig() {
    return (
        <div>
            <div className="flex flex-col md:flex-row items-center justify-between mb-8 gap-4">
                <div>
                    <h2 className="text-2xl font-bold text-text-main">Configuración</h2>
                    <p className="text-text-muted text-sm mt-1">Configuración general de la barbería y landing page.</p>
                </div>
            </div>

            <div className="bg-surface border border-surface-border p-12 rounded-2xl text-center">
                <div className="w-16 h-16 bg-surface-highlight rounded-full flex items-center justify-center mx-auto mb-4">
                    <Settings className="w-8 h-8 text-text-muted" />
                </div>
                <h3 className="text-lg font-medium text-text-main mb-2">Configuración</h3>
                <p className="text-text-muted">Esta sección está en desarrollo. Próximamente podrás configurar la información de tu barbería y la landing page.</p>
            </div>
        </div>
    )
}
