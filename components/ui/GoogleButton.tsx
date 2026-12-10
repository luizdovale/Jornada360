import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { googleLoginAvailable, startGoogle } from '../../lib/googleAuth';
import { useToast } from '../../hooks/useToast';

export const GoogleLogo: React.FC = () => (
    <svg aria-hidden="true" viewBox="0 0 18 18" className="h-[18px] w-[18px] flex-shrink-0">
        <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z" />
        <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18z" />
        <path fill="#FBBC05" d="M3.97 10.72a5.4 5.4 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l3.01-2.33z" />
        <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.59C13.46.89 11.43 0 9 0A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58z" />
    </svg>
);

// "Entrar com Google" das telas de login e cadastro. Quem já tem conta com o mesmo
// e-mail entra nela.
const GoogleButton: React.FC = () => {
    const { toast } = useToast();
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    if (!googleLoginAvailable) return null;

    const handleClick = async () => {
        setLoading(true);
        try {
            const result = await startGoogle('login');
            if (result === 'done') navigate('/', { replace: true });
            if (result === 'canceled') setLoading(false);
        } catch (e) {
            console.error('Erro ao abrir o login do Google:', e);
            toast({ title: 'Não foi possível entrar com o Google', description: 'Tente novamente em instantes.', variant: 'destructive' });
            setLoading(false);
        }
    };

    return (
        <div className="mt-4">
            <div className="mb-4 flex items-center gap-3 text-xs text-gray-400">
                <span className="h-px flex-1 bg-gray-200" />
                ou
                <span className="h-px flex-1 bg-gray-200" />
            </div>
            <button
                type="button"
                onClick={handleClick}
                disabled={loading}
                className="flex w-full items-center justify-center gap-3 rounded-xl border border-gray-200 bg-white py-3 text-sm font-semibold text-gray-700 transition active:scale-[0.98] disabled:opacity-50"
            >
                {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <><GoogleLogo />Continuar com Google</>}
            </button>
        </div>
    );
};

export default GoogleButton;
