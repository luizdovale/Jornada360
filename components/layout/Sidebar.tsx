
import React from 'react';
// @ts-ignore
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { Home, List, Settings, FileText, LogOut, X, User, CalendarDays, ShieldCheck, Crown, Wallet } from 'lucide-react';
import Jornada360Icon from '../ui/Jornada360Icon';

const NavItem = ({ icon: Icon, label, path, onClick, highlight = false }: { icon: any, label: string, path?: string, onClick?: () => void, highlight?: boolean }) => {
    const navigate = useNavigate();
    const handleClick = () => {
        if (path) navigate(path);
        if (onClick) onClick();
    };

    return (
        <button onClick={handleClick} className={`w-full flex items-center gap-4 px-3 py-3 rounded-xl transition-colors ${highlight ? 'bg-accent/10 border border-accent/20' : 'hover:bg-primary/15'}`}>
            <Icon className={`w-5 h-5 ${highlight ? 'text-accent' : 'text-accent'}`} />
            <span className={`text-sm font-medium ${highlight ? 'text-accent font-bold' : 'text-white'}`}>{label}</span>
        </button>
    );
};

const Sidebar: React.FC<{ isOpen: boolean; setIsOpen: (isOpen: boolean) => void; }> = ({ isOpen, setIsOpen }) => {
    const { signOut, isAdmin, isPro } = useAuth();
    const navigate = useNavigate();

    const handleLogout = async () => {
        await signOut();
        navigate('/login');
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black/60 z-50 transition-opacity duration-300" onClick={() => setIsOpen(false)}>
            <div
                // position: fixed ignora o padding-top de safe-area aplicado no <body>, então o
                // topo do menu fica embaixo do notch/Dynamic Island — por isso o padding vertical
                // aqui soma explicitamente env(safe-area-inset-*) em vez de usar só p-6.
                className={`fixed top-0 left-0 h-full w-72 bg-primary-dark shadow-lg px-6 flex flex-col gap-8 transition-transform duration-300 transform ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}
                style={{
                    paddingTop: 'calc(1.5rem + env(safe-area-inset-top))',
                    paddingBottom: 'calc(1.5rem + var(--safe-bottom))',
                }}
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex justify-between items-center">
                    <div className="flex items-center gap-3">
                        <Jornada360Icon variant="light" className="w-10 h-10" />
                        <span className="text-white font-bold text-lg">Jornada360</span>
                    </div>
                    <button onClick={() => setIsOpen(false)} className="text-muted-foreground hover:text-white">
                        <X />
                    </button>
                </div>

                <nav className="flex flex-col gap-2 flex-1">
                    <NavItem icon={Home} label="Home" path="/" onClick={() => setIsOpen(false)}/>
                    <NavItem icon={List} label="Minhas Jornadas" path="/journeys" onClick={() => setIsOpen(false)}/>
                    <NavItem icon={CalendarDays} label="Calendário de Escala" path="/calendar" onClick={() => setIsOpen(false)}/>
                    <NavItem icon={Settings} label="Configurações" path="/settings" onClick={() => setIsOpen(false)}/>
                    <NavItem icon={FileText} label="Exportar PDF" path="/reports" onClick={() => setIsOpen(false)}/>
                    <NavItem icon={Wallet} label="Estimativa de ganhos" path="/earnings" onClick={() => setIsOpen(false)}/>
                    <NavItem icon={User} label="Meu Perfil" path="/profile" onClick={() => setIsOpen(false)}/>
                    {/* Assinantes também precisam chegar à tela de assinatura (ver status, pagar cobrança, cancelar). */}
                    {isPro ? (
                        <NavItem icon={Crown} label="Minha Assinatura" path="/subscription" onClick={() => setIsOpen(false)} />
                    ) : (
                        <NavItem icon={Crown} label="Seja PRO" path="/subscription" onClick={() => setIsOpen(false)} highlight />
                    )}
                    {isAdmin && (
                        <NavItem icon={ShieldCheck} label="Painel DEV" path="/dev" onClick={() => setIsOpen(false)} highlight />
                    )}
                </nav>

                <div>
                    <a
                        href="https://www.valetechsolucoes.com.br"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block px-3 py-2 text-xs text-primary-medium hover:text-white"
                    >
                        valetechsolucoes.com.br
                    </a>
                    <NavItem icon={LogOut} label="Sair" onClick={handleLogout}/>
                </div>
            </div>
        </div>
    );
};

export default Sidebar;
