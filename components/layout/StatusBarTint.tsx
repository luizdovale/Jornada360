import React, { useEffect } from 'react';
import { Capacitor, SystemBars, SystemBarsStyle, SystemBarType } from '@capacitor/core';

/** Barra de status em azul-marinho, para telas com cabeçalho escuro. */
const StatusBarTint: React.FC<{ minHeight?: number }> = ({ minHeight = 0 }) => {
    // App Android: ícones claros na barra de status enquanto o topo é azul-marinho.
    useEffect(() => {
        if (Capacitor.getPlatform() !== 'android') return;
        const bar = SystemBarType.StatusBar;
        SystemBars.setStyle({ style: SystemBarsStyle.Dark, bar }).catch(() => {});
        return () => { SystemBars.setStyle({ style: SystemBarsStyle.Default, bar }).catch(() => {}); };
    }, []);

    // Sem esta faixa aparece o fundo claro do <body> (safe-area).
    return <div aria-hidden="true" className="fixed top-0 inset-x-0 z-40 bg-[#1E263C]" style={{ height: `max(env(safe-area-inset-top, 0px), ${minHeight}px)` }} />;
};

export default StatusBarTint;
