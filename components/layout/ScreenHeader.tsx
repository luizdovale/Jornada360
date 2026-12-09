import React from 'react';
import { ArrowLeft } from 'lucide-react';
import StatusBarTint from './StatusBarTint';

/** Barra superior curta das telas internas: voltar à esquerda e título no centro. */
const ScreenHeader: React.FC<{ title: string; onBack: () => void }> = ({ title, onBack }) => (
    <>
        <StatusBarTint />
        <header className="sticky z-30 bg-navy-gradient text-white" style={{ top: 'env(safe-area-inset-top)' }}>
            <div className="relative mx-auto flex h-14 max-w-md items-center justify-center px-2 md:max-w-2xl">
                <button type="button" onClick={onBack} aria-label="Voltar" className="absolute left-2 flex h-11 w-11 items-center justify-center rounded-full active:bg-white/10">
                    <ArrowLeft className="w-5 h-5" />
                </button>
                <h1 className="text-base font-semibold">{title}</h1>
            </div>
        </header>
    </>
);

export default ScreenHeader;
