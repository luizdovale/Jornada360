
import React, { useState, useMemo, useEffect } from 'react';
// @ts-ignore
import { useNavigate } from 'react-router-dom';
import { useJourneys } from '../contexts/JourneyContext';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabaseClient';
import { getMonthSummary, getLocalDateString, addDaysToDateString, getPeriodMonthDate, formatPeriodRange } from '../lib/utils';
import { FileDown, Clock, Map, Lock, Gift, ChevronDown, Info } from 'lucide-react';
import PdfPreviewModal from '../components/ui/PdfPreviewModal';
import { buildReportPdf } from '../lib/reportPdf';
import DateField from '../components/ui/DateField';
import ScreenHeader from '../components/layout/ScreenHeader';

type ReportType = 'hours' | 'km';

// Relatório grátis do plano free usado no mês (1 por mês do calendário).
type FreeReportUsage = { report_type: ReportType; period_start: string; period_end: string };

const ReportsPage: React.FC = () => {
    const { journeys, settings, settingsAt, getPeriod } = useJourneys();
    const { user, isPro } = useAuth();
    const navigate = useNavigate();
    const [reportType, setReportType] = useState<ReportType>('hours');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [pdfPreviewUrl, setPdfPreviewUrl] = useState('');
    const [isGenerating, setIsGenerating] = useState(false);
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [selectedOptionIndex, setSelectedOptionIndex] = useState<number>(1);

    // Plano free: 1 relatório por mês do calendário. Baixar de novo o mesmo
    // relatório (tipo e período) não conta outro.
    const [freeUsage, setFreeUsage] = useState<FreeReportUsage | null>(null);
    const [freeUsageLoaded, setFreeUsageLoaded] = useState(false);
    const now = new Date();
    const currentMonth = getLocalDateString(new Date(now.getFullYear(), now.getMonth(), 1));
    const currentMonthName = now.toLocaleDateString('pt-BR', { month: 'long' });
    const nextMonthName = new Date(now.getFullYear(), now.getMonth() + 1, 1).toLocaleDateString('pt-BR', { month: 'long' });

    useEffect(() => {
        if (!user || isPro) return;
        let cancelled = false;
        supabase
            .from('free_report_usage')
            .select('report_type, period_start, period_end')
            .eq('user_id', user.id)
            .eq('month', currentMonth)
            .maybeSingle()
            .then(({ data, error }: { data: FreeReportUsage | null, error: any }) => {
                if (cancelled) return;
                if (error) console.error('Erro ao consultar relatório grátis:', error);
                setFreeUsage(data ?? null);
                setFreeUsageLoaded(true);
            });
        return () => { cancelled = true; };
    }, [user, isPro, currentMonth]);

    // Com o controle de KM desligado nas Configurações, só existe o relatório de Ponto.
    const kmEnabled = settings?.km_enabled !== false;
    useEffect(() => {
        if (!kmEnabled && reportType === 'km') setReportType('hours');
    }, [kmEnabled, reportType]);

    const isSameAsFreeReport = !!freeUsage && freeUsage.report_type === reportType
        && freeUsage.period_start === startDate && freeUsage.period_end === endDate;
    const canGenerateFree = !isPro && freeUsageLoaded && (!freeUsage || isSameAsFreeReport);

    // Períodos contábeis com o mesmo nome usado no Início (o mês em que o
    // período começa): o próximo, o atual e os 10 anteriores. Respeita trocas
    // de dia contábil, que podem criar um período de transição mais curto.
    const monthOptions = useMemo(() => {
        if (!getPeriod) return [];
        const current = getPeriod(getLocalDateString());
        const periods = [getPeriod(addDaysToDateString(current.end, 1)), current];
        let p = current;
        for (let i = 0; i < 10; i++) {
            p = getPeriod(addDaysToDateString(p.start, -1));
            periods.push(p);
        }

        const named = periods.map(period => {
            const monthDate = getPeriodMonthDate(period);
            const label = monthDate.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
            return { period, monthDate, label: label.charAt(0).toUpperCase() + label.slice(1) };
        });

        return named.map((o, i) => {
            // Dois períodos no mesmo mês (troca de dia contábil): mostra as datas.
            const repeated = named.filter(x => x.label === o.label).length > 1;
            const calendarEnd = new Date(o.monthDate.getFullYear(), o.monthDate.getMonth() + 1, 0);
            return {
                label: repeated ? `${o.label} (${formatPeriodRange(o.period)})` : o.label,
                cycleStart: o.period.start,
                cycleEnd: o.period.end,
                calendarStart: getLocalDateString(o.monthDate),
                calendarEnd: getLocalDateString(calendarEnd),
                value: i - 1,
            };
        });
    }, [getPeriod]);

    useEffect(() => {
        if (monthOptions.length > 0) {
            const currentOption = monthOptions[selectedOptionIndex];
            if (reportType === 'hours') {
                setStartDate(currentOption.cycleStart);
                setEndDate(currentOption.cycleEnd);
            } else {
                setStartDate(currentOption.calendarStart);
                setEndDate(currentOption.calendarEnd);
            }
        }
    }, [selectedOptionIndex, monthOptions, reportType]);

    // Reserva o relatório grátis do mês antes de gerar. O banco aceita só um por
    // mês (unique), então vale também entre aparelhos diferentes.
    const claimFreeReport = async (): Promise<boolean> => {
        if (!user) return false;
        const usage: FreeReportUsage = { report_type: reportType, period_start: startDate, period_end: endDate };
        const { error } = await supabase
            .from('free_report_usage')
            .insert({ user_id: user.id, month: currentMonth, ...usage });
        if (!error) {
            setFreeUsage(usage);
            return true;
        }
        if (error.code === '23505') {
            const { data } = await supabase
                .from('free_report_usage')
                .select('report_type, period_start, period_end')
                .eq('user_id', user.id)
                .eq('month', currentMonth)
                .maybeSingle();
            setFreeUsage(data ?? null);
            if (data && data.report_type === usage.report_type && data.period_start === usage.period_start && data.period_end === usage.period_end) {
                return true;
            }
            alert('Você já usou seu relatório grátis deste mês em outro aparelho.');
            return false;
        }
        console.error('Erro ao reservar relatório grátis:', error);
        alert('Não foi possível liberar o relatório grátis. Tente novamente.');
        return false;
    };

    const generatePdf = async () => {
        if (!isPro && !canGenerateFree) {
            navigate('/subscription');
            return;
        }

        const filtered = journeys.filter(j => j.date >= startDate && j.date <= endDate);
        
        if (!filtered.length) {
            alert('Nenhum registro encontrado para o período selecionado.');
            return;
        }

        if (!settings || !settingsAt) {
            alert('Configurações não encontradas.');
            return;
        }

        if (!isPro && !freeUsage && !(await claimFreeReport())) {
            return;
        }

        setIsGenerating(true);
        
        try {
            const summary = getMonthSummary(filtered, settingsAt);
            if (reportType === 'hours') {
                const currentOption = monthOptions[selectedOptionIndex];
                const calendarFiltered = journeys.filter(j => j.date >= currentOption.calendarStart && j.date <= currentOption.calendarEnd);
                summary.totalDiasTrabalhados = getMonthSummary(calendarFiltered, settingsAt).totalDiasTrabalhados;
            }

            setPdfPreviewUrl(buildReportPdf({
                type: reportType,
                journeys: filtered,
                settingsAt,
                summary,
                userName: user?.user_metadata?.nome || 'Usuário',
                startDate,
                endDate,
            }));
            setIsModalOpen(true);
        } catch (e: any) { 
            console.error("Erro PDF:", e);
            alert(`Erro ao gerar o relatório: ${e.message}`); 
        } finally { 
            setIsGenerating(false); 
        }
    };

    const formatDate = (date: string, opts?: Intl.DateTimeFormatOptions) => new Date(date + 'T00:00:00').toLocaleDateString('pt-BR', opts);
    const shortDate = (date: string) => formatDate(date, { day: '2-digit', month: '2-digit' });
    // PRO, grátis disponível ou ainda consultando: botão principal em azul.
    const unlocked = isPro || canGenerateFree || !freeUsageLoaded;
    const reportTypes = [
        { value: 'hours' as ReportType, icon: Clock, label: 'Ponto e horas' },
        { value: 'km' as ReportType, icon: Map, label: 'KM rodado' },
    ];

    // Linha de uma lista agrupada, no mesmo padrão da tela de jornada.
    const rowStyle = 'flex items-center justify-between gap-3 min-h-[48px] px-4';
    const pillBox = 'h-8 px-3 rounded-lg bg-primary-light text-base font-medium';

    return (
        <div className="min-h-screen bg-background text-foreground font-sans">
            <ScreenHeader title="Relatórios" onBack={() => navigate('/')} />

            <div className="mx-auto flex max-w-md flex-col gap-4 px-4 pt-4 pb-40 md:max-w-2xl">
                {kmEnabled && (
                    <div role="group" aria-label="Tipo de relatório" className="grid grid-cols-2 gap-3">
                        {reportTypes.map(({ value, icon: Icon, label }) => (
                            <button
                                key={value}
                                type="button"
                                aria-pressed={reportType === value}
                                onClick={() => setReportType(value)}
                                className={`h-12 rounded-xl text-sm flex items-center justify-center gap-2 shadow-soft transition-colors
                                    ${reportType === value ? 'bg-primary text-white font-semibold' : 'bg-white text-muted-foreground'}`}
                            >
                                <Icon className="w-4 h-4" /> {label}
                            </button>
                        ))}
                    </div>
                )}

                <div className="bg-white rounded-xl shadow-soft divide-y divide-gray-100">
                    <div className={rowStyle}>
                        <label htmlFor="report_month" className="text-sm text-primary-dark whitespace-nowrap">Mês de referência</label>
                        <div className="relative min-w-0">
                            <select
                                id="report_month"
                                value={selectedOptionIndex}
                                onChange={(e) => setSelectedOptionIndex(parseInt(e.target.value))}
                                className={`${pillBox} w-full appearance-none pr-8 text-primary-dark outline-none focus:ring-2 focus:ring-primary/30`}
                            >
                                {monthOptions.map((o, i) => (
                                    <option key={i} value={i}>{o.label}</option>
                                ))}
                            </select>
                            <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                        </div>
                    </div>
                    <div className={rowStyle}>
                        <label htmlFor="report_start" className="text-sm text-primary-dark">Início</label>
                        <DateField id="report_start" value={startDate} onChange={setStartDate} boxClassName={pillBox} iconClassName="hidden" />
                    </div>
                    <div className={rowStyle}>
                        <label htmlFor="report_end" className="text-sm text-primary-dark">Fim</label>
                        <DateField id="report_end" value={endDate} onChange={setEndDate} boxClassName={pillBox} iconClassName="hidden" />
                    </div>
                </div>

                <p className="flex items-start gap-1.5 px-4 text-xs text-muted-foreground">
                    <Info className="w-3.5 h-3.5 mt-px flex-shrink-0" />
                    {reportType === 'hours'
                        ? 'O período segue o ciclo de fechamento das suas configurações.'
                        : 'O relatório de KM usa o mês do calendário (do dia 1 ao último dia).'}
                </p>

                {!isPro && freeUsageLoaded && (
                    <div className="bg-white rounded-xl shadow-soft px-4 py-3">
                        <p className="flex items-start gap-2 text-xs text-gray-600 leading-relaxed">
                            <Gift className={`w-4 h-4 flex-shrink-0 ${freeUsage ? 'text-gray-400' : 'text-primary'}`} />
                            {freeUsage ? (
                                <span>
                                    Relatório grátis de {currentMonthName} já usado
                                    ({freeUsage.report_type === 'hours' ? 'Ponto' : 'KM'}, {shortDate(freeUsage.period_start)} a {shortDate(freeUsage.period_end)}).
                                    Você pode baixá-lo de novo; outro, só a partir de 1º de {nextMonthName}.
                                </span>
                            ) : (
                                <span>
                                    <span className="font-medium text-primary-dark">1 relatório grátis</span> disponível em {currentMonthName}. Confira o tipo e o período antes de gerar.
                                </span>
                            )}
                        </p>
                    </div>
                )}
            </div>

            <div
                className="fixed bottom-0 inset-x-0 z-40 bg-background/95 px-4 pt-3 backdrop-blur"
                style={{ paddingBottom: 'calc(0.75rem + var(--safe-bottom))' }}
            >
                <div className="mx-auto max-w-md space-y-2 md:max-w-2xl">
                    <button
                        type="button"
                        onClick={generatePdf}
                        disabled={isGenerating || (!isPro && !freeUsageLoaded)}
                        className={`w-full h-12 rounded-xl text-sm font-bold transition-colors flex items-center justify-center gap-2 disabled:opacity-60
                            ${unlocked
                                ? 'bg-primary text-white hover:bg-primary-dark'
                                : 'bg-white text-primary-dark border border-gray-300 hover:bg-gray-50'}`}
                    >
                        {isGenerating ? (
                            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        ) : unlocked ? (
                            <FileDown className="w-4 h-4" />
                        ) : (
                            <Lock className="w-4 h-4 text-gray-500" />
                        )}
                        {isGenerating ? "Gerando..."
                            : isPro ? "Gerar PDF"
                            : !freeUsageLoaded ? "Verificando..."
                            : canGenerateFree ? (isSameAsFreeReport ? "Baixar novamente" : "Gerar relatório grátis")
                            : "Assinar PRO para gerar"}
                    </button>
                    {!isPro && (
                        <p className="text-[11px] text-center text-gray-400">Relatórios ilimitados no plano PRO.</p>
                    )}
                </div>
            </div>

            <PdfPreviewModal 
                isOpen={isModalOpen} 
                onClose={() => setIsModalOpen(false)} 
                pdfUrl={pdfPreviewUrl} 
                fileName={`Jornada360_${reportType === 'hours' ? 'Ponto' : 'KM'}_${startDate}_${endDate}.pdf`} 
            />
        </div>
    );
};

export default ReportsPage;