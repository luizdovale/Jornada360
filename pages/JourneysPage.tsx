
import React, { useState, useEffect, useMemo } from 'react';
// @ts-ignore
import { useLocation, useNavigate } from 'react-router-dom';
import { useJourneys } from '../contexts/JourneyContext';
import { Journey } from '../types';
import { calculateJourney, formatMinutesToHours, getLocalDateString, getTripLabel } from '../lib/utils';
import Skeleton from '../components/ui/Skeleton';
import ConfirmationModal from '../components/ui/ConfirmationModal';
import ScreenHeader from '../components/layout/ScreenHeader';
import { Plus, Edit2, Trash2, ListX, ChevronDown } from 'lucide-react';

const JourneyItem: React.FC<{ 
    journey: Journey, 
    onEdit: (id: string) => void, 
    onDelete: (id: string) => void,
    isExpanded: boolean,
    onToggleExpand: () => void
}> = ({ journey, onEdit, onDelete, isExpanded, onToggleExpand }) => {
    const { settings, settingsAt } = useJourneys();
    
    if (!settings || !settingsAt || !journey) return null;

    // Configurações vigentes no dia da jornada, não as de hoje.
    const daySettings = settingsAt(journey.date);
    let calcs;
    try {
        calcs = calculateJourney(journey, daySettings);
    } catch (e) {
        console.error("Erro ao calcular jornada:", e);
        calcs = { totalTrabalhado: 0, horasExtras50: 0, horasExtras100: 0, adicionalNoturno: 0, kmRodados: 0 };
    }

    let dayOfWeek = '-';
    let day = 0;
    
    if (journey.date) {
        try {
            const dateObj = new Date(journey.date + 'T00:00:00');
            if (!isNaN(dateObj.getTime())) {
                dayOfWeek = dateObj.toLocaleDateString('pt-BR', { weekday: 'short' });
                day = dateObj.getDate();
            }
        } catch (e) {
            console.error("Data inválida:", journey.date);
        }
    }
    
    let statusLabel = 'Dia normal';
    let statusColorClass = 'text-primary-dark';

    if (journey.is_day_off) {
        statusLabel = 'Folga';
        statusColorClass = 'text-red-700';
    } else if (journey.is_folga_trabalhada) {
        statusLabel = 'Folga trabalhada';
        statusColorClass = 'text-yellow-700';
    } else if (journey.is_plantao) {
        statusLabel = 'Plantão';
    } else if (journey.is_feriado) {
        statusLabel = 'Feriado';
        statusColorClass = 'text-yellow-700';
    }

    const hhmm = (time?: string) => (time || '--:--').slice(0, 5);

    const stats = [
        { label: 'Trab.', value: formatMinutesToHours(calcs.totalTrabalhado) },
        { label: '50%', value: formatMinutesToHours(calcs.horasExtras50) },
        { label: '100%', value: formatMinutesToHours(calcs.horasExtras100) },
        { label: 'Noturno', value: formatMinutesToHours(calcs.adicionalNoturno) },
        ...(settings.km_enabled && !journey.is_plantao ? [{ label: 'KM', value: calcs.kmRodados.toFixed(1) }] : []),
    ];

    const details: { label: string; value: React.ReactNode }[] = [];
    if (journey.is_day_off && settings.km_enabled && calcs.kmRodados > 0) details.push({ label: 'KM rodados', value: calcs.kmRodados.toFixed(1) });
    if (journey.deliveries !== undefined && journey.deliveries > 0) details.push({ label: 'Entregas', value: journey.deliveries });
    if (!journey.is_day_off && !journey.is_plantao && journey.meal_start && journey.meal_end) details.push({ label: 'Refeição', value: `${hhmm(journey.meal_start)} - ${hhmm(journey.meal_end)}` });
    if (journey.rv_number && !journey.is_plantao) details.push({ label: getTripLabel(daySettings), value: journey.rv_number });
    if (journey.notes) details.push({ label: 'Observação', value: journey.notes });

    return (
        <div>
            <button type="button" onClick={onToggleExpand} aria-expanded={isExpanded} className="flex w-full items-center gap-3 px-4 py-2.5 text-left">
                <span className="w-9 flex-shrink-0 text-center">
                    <span className="block text-xs text-muted-foreground">{dayOfWeek.replace('.', '')}</span>
                    <span className="block text-lg font-semibold leading-tight text-primary-dark">{day}</span>
                </span>
                <span className="min-w-0 flex-1">
                    <span className={`block truncate text-sm font-medium ${statusColorClass}`}>{statusLabel}</span>
                    <span className="block text-xs text-muted-foreground">
                        {journey.is_day_off ? 'Sem horário' : `${hhmm(journey.start_at)} - ${hhmm(journey.end_at)}`}
                    </span>
                </span>
                <span className="text-sm font-semibold text-primary-dark">
                    {journey.is_day_off ? '—' : formatMinutesToHours(calcs.totalTrabalhado)}
                </span>
                <ChevronDown className={`w-4 h-4 flex-shrink-0 text-gray-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
            </button>

            {isExpanded && (
                <div className="px-4 pb-3">
                    {!journey.is_day_off && (
                        <div className="mb-2 flex rounded-lg bg-primary-light/60 py-2">
                            {stats.map(stat => (
                                <div key={stat.label} className="min-w-0 flex-1 text-center">
                                    <p className="text-xs font-semibold text-primary-dark">{stat.value}</p>
                                    <p className="text-[11px] text-muted-foreground">{stat.label}</p>
                                </div>
                            ))}
                        </div>
                    )}
                    {details.map(detail => (
                        <div key={detail.label} className="flex justify-between gap-4 py-1 text-sm">
                            <span className="text-muted-foreground">{detail.label}</span>
                            <span className="min-w-0 break-words text-right text-primary-dark">{detail.value}</span>
                        </div>
                    ))}
                    <div className="mt-2 flex gap-2">
                        <button type="button" onClick={() => onEdit(journey.id)} className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-primary-light text-sm font-semibold text-primary-dark">
                            <Edit2 className="w-4 h-4" />Editar
                        </button>
                        <button type="button" onClick={() => onDelete(journey.id)} className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-red-50 text-sm font-semibold text-red-700">
                            <Trash2 className="w-4 h-4" />Excluir
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

const JourneyItemSkeleton: React.FC = () => (
    <div className="flex items-center gap-3 px-4 py-3">
        <Skeleton className="h-9 w-9" />
        <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-3 w-20" />
        </div>
        <Skeleton className="h-4 w-12" />
    </div>
);

const JourneysPage: React.FC = () => {
    const { journeys, loading, deleteJourney, settings, settingsAt, getPeriod } = useJourneys();
    const [isConfirmOpen, setIsConfirmOpen] = useState(false);
    const [journeyToDelete, setJourneyToDelete] = useState<string | null>(null);
    const [expandedJourneyId, setExpandedJourneyId] = useState<string | null>(null);

    const location = useLocation();
    const navigate = useNavigate();
    
    const [filterPeriod, setFilterPeriod] = useState<'current_month' | 'last_7_days' | 'all'>('current_month');
    const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'total_hours_desc' | 'extra_hours_desc'>('date_desc');

    useEffect(() => {
        if (loading) return;

        const params = new URLSearchParams(location.search);
        const newJourney = params.get('new');
        const editJourneyId = params.get('edit');
        
        if (newJourney === 'true') {
            navigate('/journeys/new', { replace: true });
        } else if (editJourneyId) {
            navigate(`/journeys/edit/${editJourneyId}`, { replace: true });
        }
    }, [location.search, navigate, loading]);

    const filteredAndSortedJourneys = useMemo(() => {
        if (!settings || !settingsAt || !getPeriod || !journeys) return [];

        let filtered = [...journeys];
        const now = new Date();
        
        try {
            if (filterPeriod === 'current_month') {
                const period = getPeriod(getLocalDateString(now));
                filtered = journeys.filter(j => !!j && !!j.date && j.date >= period.start && j.date <= period.end);
            } else if (filterPeriod === 'last_7_days') {
                const sevenDaysAgo = new Date(now);
                sevenDaysAgo.setDate(now.getDate() - 7);
                sevenDaysAgo.setHours(0, 0, 0, 0);
                
                filtered = journeys.filter(j => {
                    if (!j || !j.date) return false;
                    try {
                        const d = new Date(j.date + 'T00:00:00');
                        if (isNaN(d.getTime())) return false;
                        return d >= sevenDaysAgo;
                    } catch { return false; }
                });
            }
        } catch (e) {
            console.error("Erro no filtro:", e);
            filtered = journeys;
        }

        filtered.sort((a, b) => {
            try {
                if (!a || !b) return 0;
                
                const dateA = a.date ? new Date(a.date + 'T00:00:00').getTime() : 0;
                const dateB = b.date ? new Date(b.date + 'T00:00:00').getTime() : 0;

                switch (sortBy) {
                    case 'date_asc': return dateA - dateB;
                    case 'total_hours_desc': 
                        return calculateJourney(b, settingsAt(b.date)).totalTrabalhado - calculateJourney(a, settingsAt(a.date)).totalTrabalhado;
                    case 'extra_hours_desc': 
                        const calcA = calculateJourney(a, settingsAt(a.date));
                        const calcB = calculateJourney(b, settingsAt(b.date));
                        const extraA = calcA.horasExtras50 + calcA.horasExtras100;
                        const extraB = calcB.horasExtras50 + calcB.horasExtras100;
                        return extraB - extraA;
                    default: return dateB - dateA;
                }
            } catch (e) {
                return 0;
            }
        });
        
        return filtered;
    }, [journeys, settings, settingsAt, getPeriod, filterPeriod, sortBy]);

    const handleEdit = (id: string) => {
        navigate(`/journeys/edit/${id}`);
    };

    const handleDeleteRequest = (id: string) => {
        setJourneyToDelete(id);
        setIsConfirmOpen(true);
    };
    
    const handleConfirmDelete = () => {
        if (journeyToDelete) deleteJourney(journeyToDelete);
        setJourneyToDelete(null);
    };
    
    const handleAddNew = () => {
        navigate('/journeys/new');
    };

    const handleToggleExpand = (id: string) => {
        setExpandedJourneyId(prevId => (prevId === id ? null : id));
    };

    const formatDay = (date: string) => date.split('-').slice(1).reverse().join('/');
    const period = filterPeriod === 'current_month' && getPeriod ? getPeriod(getLocalDateString()) : null;
    const count = filteredAndSortedJourneys.length;
    const countLabel = `${count} ${count === 1 ? 'jornada' : 'jornadas'}`;
    const filters = [
        { value: 'current_month', label: 'Mês contábil' },
        { value: 'last_7_days', label: '7 dias' },
        { value: 'all', label: 'Todos' },
    ] as const;

    return (
        <div className="min-h-screen bg-background text-foreground font-sans">
            <ConfirmationModal isOpen={isConfirmOpen} onClose={() => setIsConfirmOpen(false)} onConfirm={handleConfirmDelete} title="Confirmar Exclusão" message="Tem certeza que deseja deletar esta jornada? Esta ação não pode ser desfeita." confirmText="Sim, Deletar" />

            <ScreenHeader title="Minhas Jornadas" onBack={() => navigate('/')} />

            <div className="mx-auto max-w-md px-4 pt-4 pb-28 md:max-w-2xl">
                <div className="grid grid-cols-3 gap-2">
                    {filters.map(filter => (
                        <button
                            key={filter.value}
                            type="button"
                            onClick={() => setFilterPeriod(filter.value)}
                            aria-pressed={filterPeriod === filter.value}
                            className={`h-10 rounded-lg text-sm shadow-soft ${filterPeriod === filter.value ? 'bg-primary font-semibold text-white' : 'bg-white text-muted-foreground'}`}
                        >
                            {filter.label}
                        </button>
                    ))}
                </div>

                <div className="mt-3 mb-1.5 flex items-center justify-between gap-2 px-1 text-xs text-muted-foreground">
                    <span>{loading ? '' : period ? `${formatDay(period.start)} a ${formatDay(period.end)} · ${countLabel}` : countLabel}</span>
                    <span className="relative flex-shrink-0">
                        <select aria-label="Ordenar por" value={sortBy} onChange={(e) => setSortBy(e.target.value as any)} className="h-8 w-36 appearance-none bg-transparent pr-5 text-right text-sm text-primary-dark outline-none" style={{ textAlignLast: 'right' }}>
                            <option value="date_desc">Mais recentes</option>
                            <option value="date_asc">Mais antigas</option>
                            <option value="total_hours_desc">Mais horas</option>
                            <option value="extra_hours_desc">Mais extras</option>
                        </select>
                        <ChevronDown className="pointer-events-none absolute right-0 top-1/2 w-4 h-4 -translate-y-1/2 text-gray-400" />
                    </span>
                </div>

                {loading ? (
                    <div className="bg-white rounded-xl shadow-soft divide-y divide-gray-100"><JourneyItemSkeleton /><JourneyItemSkeleton /><JourneyItemSkeleton /></div>
                ) : journeys.length === 0 ? (
                    <div className="flex flex-col items-center gap-3 rounded-xl bg-white px-4 py-10 text-center shadow-soft">
                        <ListX className="w-10 h-10 text-muted-foreground" />
                        <p className="text-sm font-semibold text-primary-dark">Nenhuma jornada registrada.</p>
                        <p className="text-sm text-muted-foreground">Toque em "Adicionar jornada" para registrar a primeira.</p>
                    </div>
                ) : count === 0 ? (
                    <div className="rounded-xl bg-white px-4 py-10 text-center shadow-soft"><p className="text-sm text-muted-foreground">Nenhuma jornada encontrada para os filtros selecionados.</p></div>
                ) : (
                    <div className="bg-white rounded-xl shadow-soft divide-y divide-gray-100">
                        {filteredAndSortedJourneys.map(j => (
                            <JourneyItem key={j.id} journey={j} onEdit={handleEdit} onDelete={handleDeleteRequest} isExpanded={expandedJourneyId === j.id} onToggleExpand={() => handleToggleExpand(j.id)} />
                        ))}
                    </div>
                )}
            </div>

            <div
                className="fixed bottom-0 inset-x-0 z-40 bg-background/95 px-4 pt-3 backdrop-blur"
                style={{ paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom))' }}
            >
                <button type="button" onClick={handleAddNew} className="mx-auto flex h-12 w-full max-w-md items-center justify-center gap-2 rounded-xl bg-primary text-sm font-bold text-white transition active:scale-[0.98] md:max-w-2xl">
                    <Plus className="w-4 h-4" />Adicionar jornada
                </button>
            </div>
        </div>
    );
};

export default JourneysPage;
