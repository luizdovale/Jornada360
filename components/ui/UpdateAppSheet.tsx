import React, { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { RefreshCw, X } from 'lucide-react';
import { APP_UPDATE_NOTICE } from '../../lib/featureFlags';

const STORE_URL = 'https://play.google.com/store/apps/details?id=com.jornada360.app';
const KEY = 'update-notice-day';

// O login nativo do Google chegou na versão 3.1.0: app Android sem ele é anterior.
const isOutdated = () =>
    Capacitor.getPlatform() === 'android' && !Capacitor.isPluginAvailable('GoogleSignIn');

/** Aparece no máximo uma vez por dia e some para quem atualizar. */
const UpdateAppSheet: React.FC = () => {
    const [open, setOpen] = useState(() =>
        APP_UPDATE_NOTICE && isOutdated() && localStorage.getItem(KEY) !== new Date().toDateString());

    if (!open) return null;

    const close = () => {
        localStorage.setItem(KEY, new Date().toDateString());
        setOpen(false);
    };

    return (
        <div className="fixed inset-0 z-[110] flex items-end justify-center bg-black/60 sm:items-center sm:p-4" onClick={close}>
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="update-app-title"
                className="max-h-full w-full max-w-md overflow-y-auto rounded-t-[28px] bg-white shadow-floating sm:rounded-[28px]"
                onClick={e => e.stopPropagation()}
            >
                <div className="relative bg-navy-gradient px-6 py-7 text-center">
                    <button type="button" onClick={close} aria-label="Fechar" className="absolute right-4 top-3.5 flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-white">
                        <X className="h-4 w-4" />
                    </button>
                    <img src="/assets/icone_branco.png" alt="" className="mx-auto h-20 w-20 object-contain" />
                    <p className="mt-3 text-[11px] font-semibold uppercase tracking-widest text-accent">Nova versão</p>
                </div>

                <div className="px-6 pt-5 text-center" style={{ paddingBottom: 'calc(1.25rem + var(--safe-bottom))' }}>
                    <h2 id="update-app-title" className="text-xl font-bold text-primary-dark">Atualize o Jornada360</h2>
                    <p className="mt-1.5 mb-5 text-sm text-muted-foreground">
                        Agora dá para entrar com a sua conta Google. Ao atualizar, pode ser preciso fazer login de novo.
                    </p>
                    <a href={STORE_URL} target="_blank" rel="noreferrer" onClick={close} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-bold text-white active:scale-[0.98]">
                        <RefreshCw className="h-4 w-4" />
                        Atualizar agora
                    </a>
                    <button type="button" onClick={close} className="mt-1 w-full py-3 text-[13px] font-semibold text-muted-foreground">
                        Agora não
                    </button>
                </div>
            </div>
        </div>
    );
};

export default UpdateAppSheet;
