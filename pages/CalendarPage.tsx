import React, { useEffect, useState } from 'react';
// @ts-ignore
import { useNavigate } from 'react-router-dom';
import { useJourneys } from '../contexts/JourneyContext';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabaseClient';
import { getDayTypeForScale, getLocalDateString } from '../lib/utils';
import { ChevronLeft, ChevronRight, Lock, Gift, Loader2 } from 'lucide-react';
import ScheduleWeekPreview from '../components/ui/ScheduleWeekPreview';
import ScreenHeader from '../components/layout/ScreenHeader';

const monthKey = (date: Date) => getLocalDateString(new Date(date.getFullYear(), date.getMonth(), 1));
const monthLabel = (key: string) => new Date(key + 'T00:00:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });

// Componente de conteúdo reutilizável para o widget e a página completa
export const CalendarPageContent: React.FC<{ isWidget?: boolean }> = ({ isWidget = false }) => {
    const { settings, settingsAt } = useJourneys();
    const { user, isPro } = useAuth();
    const navigate = useNavigate();
    const [currentDate, setCurrentDate] = useState(new Date());

    // Plano free: 1 crédito por mês do calendário libera 1 mês à escolha uma
    // única vez — fica visível só enquanto o usuário está nesta tela. Ao sair,
    // o estado abaixo se perde e o mês volta a ficar bloqueado.
    const [freeViewedMonth, setFreeViewedMonth] = useState<string | null>(null);
    const [sessionUnlockedMonth, setSessionUnlockedMonth] = useState<string | null>(null);
    const [freeUsageLoaded, setFreeUsageLoaded] = useState(false);
    const [claiming, setClaiming] = useState(false);
    const now = new Date();
    const usageMonth = monthKey(now);
    const usageMonthName = now.toLocaleDateString('pt-BR', { month: 'long' });
    const nextMonthName = new Date(now.getFullYear(), now.getMonth() + 1, 1).toLocaleDateString('pt-BR', { month: 'long' });

    useEffect(() => {
        if (!user || isPro || isWidget) return;
        let cancelled = false;
        supabase
            .from('free_calendar_usage')
            .select('viewed_month')
            .eq('user_id', user.id)
            .eq('month', usageMonth)
            .maybeSingle()
            .then(({ data, error }: { data: { viewed_month: string } | null, error: any }) => {
                if (cancelled) return;
                if (error) console.error('Erro ao consultar visualização grátis do calendário:', error);
                setFreeViewedMonth(data?.viewed_month ?? null);
                setFreeUsageLoaded(true);
            });
        return () => { cancelled = true; };
    }, [user, isPro, isWidget, usageMonth]);

    // Estados para controle do Swipe (Toque)
    const [touchStart, setTouchStart] = useState<number | null>(null);
    const [touchEnd, setTouchEnd] = useState<number | null>(null);

    // Distância mínima (em pixels) para considerar um swipe válido
    const minSwipeDistance = 50;

    const onTouchStart = (e: React.TouchEvent) => {
        setTouchEnd(null); // Reseta o fim ao tocar
        setTouchStart(e.targetTouches[0].clientX);
    };

    const onTouchMove = (e: React.TouchEvent) => {
        setTouchEnd(e.targetTouches[0].clientX);
    };

    const onTouchEnd = () => {
        if (!touchStart || !touchEnd) return;

        const distance = touchStart - touchEnd;
        const isLeftSwipe = distance > minSwipeDistance;
        const isRightSwipe = distance < -minSwipeDistance;

        if (isLeftSwipe) {
            changeMonth(1); // Deslizar para esquerda -> Próximo Mês
        }
        if (isRightSwipe) {
            changeMonth(-1); // Deslizar para direita -> Mês Anterior
        }
    };

    const changeMonth = (amount: number) => {
        setCurrentDate(prev => {
            const newDate = new Date(prev);
            newDate.setDate(1);
            newDate.setMonth(newDate.getMonth() + amount);
            return newDate;
        });
    };

    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const monthName = currentDate.toLocaleDateString('pt-BR', { month: 'long' });
    const shownMonth = monthKey(currentDate);

    const firstDayOfMonth = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);
    const emptyDays = Array.from({ length: firstDayOfMonth });

    const weekDays = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

    // Reserva o crédito do mês para o mês exibido. O banco aceita só um por
    // mês (unique), então vale também entre aparelhos diferentes.
    const claimFreeView = async () => {
        if (!user) return;
        setClaiming(true);
        const { error } = await supabase
            .from('free_calendar_usage')
            .insert({ user_id: user.id, month: usageMonth, viewed_month: shownMonth });
        if (!error) {
            setFreeViewedMonth(shownMonth);
            setSessionUnlockedMonth(shownMonth);
        } else if (error.code === '23505') {
            // Já usado (por exemplo, em outro aparelho): continua bloqueado.
            const { data } = await supabase
                .from('free_calendar_usage')
                .select('viewed_month')
                .eq('user_id', user.id)
                .eq('month', usageMonth)
                .maybeSingle();
            setFreeViewedMonth(data?.viewed_month ?? null);
        } else {
            console.error('Erro ao liberar visualização grátis:', error);
            alert('Não foi possível liberar a visualização. Tente novamente.');
        }
        setClaiming(false);
    };

    if (!settings || !settings.escala_start_date) {
        return (
            <div className="rounded-xl bg-white px-4 py-10 text-center shadow-soft">
                <p className="text-sm text-muted-foreground">Configure sua escala e o primeiro dia de trabalho para visualizar o calendário.</p>
            </div>
        );
    }

    // Widget do free: só a semana atual.
    if (!isPro && isWidget) {
        return <ScheduleWeekPreview settings={settings} settingsAt={settingsAt ?? undefined} label="Sua semana" />;
    }

    const isUnlocked = isPro || sessionUnlockedMonth === shownMonth;

    // Escala vigente em cada dia: trocar de escala não muda os meses passados.
    const dayTypes = days.map(day => {
        const date = new Date(year, month, day);
        return getDayTypeForScale(date, settingsAt ? settingsAt(getLocalDateString(date)) : settings);
    });
    const counts = [
        { label: 'Dias de trabalho', value: dayTypes.filter(type => type === 'work').length },
        { label: 'Folgas', value: dayTypes.filter(type => type === 'off').length },
    ];

    const monthGrid = (
        <div className="rounded-xl bg-white px-2 py-4 shadow-soft">
            <div className="grid grid-cols-7 gap-y-2 text-center text-sm">
                {weekDays.map((day, i) => <div key={i} className="text-xs font-semibold text-muted-foreground">{day}</div>)}

                {emptyDays.map((_, i) => <div key={`empty-${i}`}></div>)}

                {days.map(day => {
                    const dayType = dayTypes[day - 1];
                    const color = dayType === 'work' ? 'bg-primary text-white' : dayType === 'off' ? 'bg-green-100 text-green-800' : 'text-gray-800';
                    // Hoje ganha um anel, sem perder a cor de trabalho ou folga.
                    const isToday = now.getDate() === day && now.getMonth() === month && now.getFullYear() === year;

                    return (
                        <div key={day} aria-current={isToday ? 'date' : undefined} className={`mx-auto flex h-9 w-9 max-[360px]:h-8 max-[360px]:w-8 items-center justify-center rounded-full font-medium ${color} ${isToday ? 'ring-2 ring-accent ring-offset-2' : ''}`}>
                            {day}
                        </div>
                    );
                })}
            </div>

            <div className="mt-4 flex items-center justify-center gap-4 text-xs">
                <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-primary" />Trabalho</span>
                <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-green-100 ring-1 ring-green-300" />Folga</span>
                <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full ring-2 ring-inset ring-accent" />Hoje</span>
            </div>
        </div>
    );

    const arrowStyle = 'flex h-11 w-11 items-center justify-center rounded-lg text-primary-dark active:bg-primary-light';

    return (
        <div className="w-full space-y-3">
            {/* Free: a semana atual continua sempre visível. */}
            {!isPro && (
                <ScheduleWeekPreview settings={settings} settingsAt={settingsAt ?? undefined} label="Sua semana" />
            )}

            <div
                className="w-full select-none space-y-3" // select-none evita selecionar texto ao arrastar
                onTouchStart={onTouchStart}
                onTouchMove={onTouchMove}
                onTouchEnd={onTouchEnd}
            >
                <div className="flex items-center justify-between rounded-xl bg-white px-1 py-0.5 shadow-soft">
                    <button type="button" onClick={() => changeMonth(-1)} aria-label="Mês anterior" className={arrowStyle}><ChevronLeft className="w-5 h-5" /></button>
                    <h2 className="text-base font-semibold capitalize text-primary-dark">{monthName} {year}</h2>
                    <button type="button" onClick={() => changeMonth(1)} aria-label="Próximo mês" className={arrowStyle}><ChevronRight className="w-5 h-5" /></button>
                </div>

                {isUnlocked ? (
                    <>
                        {monthGrid}
                        <div className="mt-3 divide-y divide-gray-100 rounded-xl bg-white shadow-soft">
                            {counts.map(count => (
                                <div key={count.label} className="flex min-h-[48px] items-center justify-between px-4 text-sm text-primary-dark">
                                    <span>{count.label}</span>
                                    <span className="font-semibold">{count.value}</span>
                                </div>
                            ))}
                        </div>
                        {!isPro && (
                            <p className="mt-3 flex items-start gap-2 px-4 text-xs text-gray-500 leading-relaxed">
                                <Gift className="w-4 h-4 flex-shrink-0 text-primary" />
                                <span>Visualização grátis de {usageMonthName}: este mês fica visível enquanto você estiver nesta tela. Ao sair, ele volta a ficar bloqueado. Renova em 1º de {nextMonthName}.</span>
                            </p>
                        )}
                    </>
                ) : (
                    <div className="relative min-h-[320px]">
                        {/* Prévia desfocada do mês bloqueado. */}
                        <div aria-hidden="true" className="blur-[6px] opacity-50 pointer-events-none">
                            {monthGrid}
                        </div>
                        <div className="absolute inset-0 flex items-center justify-center p-2">
                            <div className="w-full bg-white rounded-xl shadow-soft p-4 text-center space-y-3">
                                <div className="w-9 h-9 mx-auto rounded-full bg-primary-light flex items-center justify-center">
                                    <Lock className="w-4 h-4 text-primary" />
                                </div>
                                {!freeUsageLoaded ? (
                                    <Loader2 className="w-5 h-5 mx-auto animate-spin text-gray-400" />
                                ) : freeViewedMonth ? (
                                    <p className="text-xs text-gray-600 leading-relaxed">
                                        Você já usou sua visualização grátis de {usageMonthName} (<span className="font-medium text-primary-dark">{monthLabel(freeViewedMonth)}</span>). Renova em 1º de {nextMonthName}.
                                    </p>
                                ) : (
                                    <div className="space-y-2">
                                        <p className="text-sm font-semibold text-primary-dark">1 visualização grátis disponível este mês</p>
                                        <p className="text-xs text-gray-500">Mostra a escala completa de um mês à sua escolha, uma única vez: ao sair desta tela, ele volta a ficar bloqueado. Com o PRO, todos os meses ficam liberados.</p>
                                        <button
                                            type="button"
                                            onClick={claimFreeView}
                                            disabled={claiming}
                                            className="w-full h-10 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary-dark transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
                                        >
                                            {claiming ? <Loader2 className="w-4 h-4 animate-spin" /> : <Gift className="w-4 h-4" />}
                                            Ver {monthName} grátis
                                        </button>
                                    </div>
                                )}
                                <button
                                    type="button"
                                    onClick={() => navigate('/subscription')}
                                    className="w-full h-10 rounded-lg bg-primary-light text-sm font-semibold text-primary-dark transition-colors"
                                >
                                    Assinar PRO
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}


const CalendarPage: React.FC = () => {
    const navigate = useNavigate();

    return (
        <div className="min-h-screen bg-background text-foreground font-sans">
            <ScreenHeader title="Calendário" onBack={() => navigate('/')} />
            <div
                className="mx-auto max-w-md px-4 pt-4 md:max-w-2xl"
                style={{ paddingBottom: 'calc(2rem + env(safe-area-inset-bottom))' }}
            >
                <CalendarPageContent />
            </div>
        </div>
    );
};

export default CalendarPage;
