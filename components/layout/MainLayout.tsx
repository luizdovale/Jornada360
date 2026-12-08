
import React, { useEffect, useState } from 'react';
import { Capacitor, SystemBars, SystemBarsStyle, SystemBarType } from '@capacitor/core';
import Header from './Header';
import Sidebar from './Sidebar';

const MainLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);

    // App Android: ícones claros na barra de status enquanto o topo é azul-marinho.
    useEffect(() => {
        if (Capacitor.getPlatform() !== 'android') return;
        const bar = SystemBarType.StatusBar;
        SystemBars.setStyle({ style: SystemBarsStyle.Dark, bar }).catch(() => {});
        return () => { SystemBars.setStyle({ style: SystemBarsStyle.Default, bar }).catch(() => {}); };
    }, []);

    return (
        <div className="min-h-screen bg-primary text-foreground font-sans">
            {/* Faixa da barra de status: sem ela aparece o fundo claro do <body> (safe-area). */}
            <div aria-hidden="true" className="fixed top-0 inset-x-0 z-40 bg-primary" style={{ height: 'env(safe-area-inset-top)' }} />
            <Sidebar isOpen={isSidebarOpen} setIsOpen={setIsSidebarOpen} />
            <div className="flex flex-col min-h-screen">
                <Header onMenuClick={() => setIsSidebarOpen(true)} />
                <main className="flex-1 bg-background rounded-t-3xl shadow-soft">
                    <div className="max-w-md mx-auto px-4 pb-8 pt-4 md:max-w-2xl lg:max-w-4xl">
                        {children}
                    </div>
                </main>
            </div>
        </div>
    );
};

export default MainLayout;