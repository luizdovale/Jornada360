import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, FileText, Info } from 'lucide-react';
import ScreenHeader from '../components/layout/ScreenHeader';
import PdfPreviewModal from '../components/ui/PdfPreviewModal';
import { useAuth } from '../contexts/AuthContext';
import { useJourneys } from '../contexts/JourneyContext';
import { useToast } from '../hooks/useToast';
import { supabase } from '../lib/supabaseClient';
import { deductionsFor, DEFAULT_PAY_SETTINGS, estimatePay, PaySettings, TAX_YEAR } from '../lib/pay';
import { buildPayPdf, PayPdfLine } from '../lib/payPdf';
import { addDaysToDateString, formatMinutesToHours, formatPeriodRange, getJourneysInPeriod, getLocalDateString } from '../lib/utils';
import { AccountingPeriod } from '../types';

const rowStyle = 'flex items-center justify-between gap-3 min-h-[48px] px-4 py-2';
const labelStyle = 'text-sm text-primary-dark';
const pillStyle = 'h-8 rounded-lg bg-primary-light px-3 text-base font-medium text-primary-dark outline-none focus:ring-2 focus:ring-primary/30';
const PERIODS_SHOWN = 12;

// O pagamento é do mês fechado em que o ciclo das horas extras termina: 21/11 a 20/12 = Dezembro/2026.
const payMonth = (period: AccountingPeriod) => {
    const name = new Date(period.end + 'T00:00:00').toLocaleDateString('pt-BR', { month: 'long' });
    return `${name[0].toUpperCase()}${name.slice(1)}/${period.end.slice(0, 4)}`;
};
const money = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
// "3.167,42" -> 3167.42
const parseMoney = (text: string) => Number(text.replace(/[^\d,]/g, '').replace(',', '.')) || 0;
const formatMoneyInput = (value: number) => (value ? value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '');

const Toggle: React.FC<{ checked: boolean; label: string; onChange: (value: boolean) => void }> = ({ checked, label, onChange }) => (
    <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative h-7 w-12 flex-shrink-0 rounded-full transition-colors ${checked ? 'bg-primary' : 'bg-gray-300'}`}
    >
        <span className={`absolute left-0.5 top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5' : ''}`} />
    </button>
);

// Valores fora do cálculo das horas, como o motorista digitou, por mês de pagamento.
type Extras = { gratification: string; bonus: string; perDiem: string; advance: string; others: string };
const NO_EXTRAS: Extras = { gratification: '', bonus: '', perDiem: '', advance: '', others: '' };

const MoneyField: React.FC<{ label: string; detail?: string; value: string; onChange: (text: string) => void }> = ({ label, detail, value, onChange }) => (
    <label className={rowStyle}>
        <span className={labelStyle}>
            {label}
            {detail && <span className="block text-xs text-muted-foreground">{detail}</span>}
        </span>
        <input
            type="text"
            inputMode="decimal"
            placeholder="0,00"
            value={value}
            onChange={e => onChange(e.target.value)}
            onBlur={() => onChange(formatMoneyInput(parseMoney(value)))}
            className={`${pillStyle} w-32 flex-shrink-0 text-right`}
        />
    </label>
);

const EarningsPage: React.FC = () => {
    const navigate = useNavigate();
    const { user } = useAuth();
    const { toast } = useToast();
    const { journeys, settingsAt, getPeriod } = useJourneys();

    const [pay, setPay] = useState<PaySettings>(DEFAULT_PAY_SETTINGS);
    const [salaryText, setSalaryText] = useState('');
    const [periodIndex, setPeriodIndex] = useState(0);
    const [extrasByPeriod, setExtrasByPeriod] = useState<Record<string, Extras>>({});
    const [saving, setSaving] = useState(false);
    const [pdfUrl, setPdfUrl] = useState('');

    useEffect(() => {
        if (!user) return;
        supabase
            .from('pay_settings')
            .select('salary, hazard_pay, night_premium, overtime_rate, holiday_rate')
            .eq('user_id', user.id)
            .maybeSingle()
            .then(({ data, error }) => {
                if (error) return console.error('Erro ao carregar remuneração:', error);
                if (!data) return;
                setPay({ ...data, salary: Number(data.salary) });
                setSalaryText(formatMoneyInput(Number(data.salary)));
            });
        supabase
            .from('pay_extras')
            .select('period_start, gratification, bonus, per_diem, advance, other_deductions')
            .eq('user_id', user.id)
            .then(({ data, error }) => {
                if (error) return console.error('Erro ao carregar prêmios e diárias:', error);
                const loaded = Object.fromEntries((data || []).map(row => [row.period_start, {
                    gratification: formatMoneyInput(Number(row.gratification)),
                    bonus: formatMoneyInput(Number(row.bonus)),
                    perDiem: formatMoneyInput(Number(row.per_diem)),
                    advance: formatMoneyInput(Number(row.advance)),
                    others: formatMoneyInput(Number(row.other_deductions)),
                }]));
                // O que já foi digitado enquanto carregava tem prioridade.
                setExtrasByPeriod(current => ({ ...loaded, ...current }));
            });
    }, [user]);

    // Ciclo atual e os anteriores, do mais novo para o mais antigo.
    const periods = useMemo(() => {
        if (!getPeriod) return [];
        const list: AccountingPeriod[] = [getPeriod(getLocalDateString())];
        while (list.length < PERIODS_SHOWN) list.push(getPeriod(addDaysToDateString(list[list.length - 1].start, -1)));
        return list;
    }, [getPeriod]);

    const period = periods[periodIndex];
    const estimate = useMemo(
        () => (period && settingsAt
            ? estimatePay(getJourneysInPeriod(journeys, period), journeys, settingsAt, period.end, pay)
            : null),
        [journeys, settingsAt, period, pay],
    );

    // Gratificação e diárias costumam se repetir: um mês ainda sem valores herda os do último
    // mês anterior que tem. Os demais campos mudam todo mês e começam vazios.
    const extrasFor = (start: string, all: Record<string, Extras>): Extras => {
        if (all[start]) return all[start];
        const previous = Object.keys(all).filter(key => key < start).sort().pop();
        return previous ? { ...NO_EXTRAS, gratification: all[previous].gratification, perDiem: all[previous].perDiem } : NO_EXTRAS;
    };
    const extras = period ? extrasFor(period.start, extrasByPeriod) : NO_EXTRAS;
    const gratification = parseMoney(extras.gratification);
    const bonus = parseMoney(extras.bonus);
    const perDiem = parseMoney(extras.perDiem);
    const advance = parseMoney(extras.advance);
    const others = parseMoney(extras.others);
    const salaryBase = (estimate?.total || 0) + gratification;
    const gross = salaryBase + bonus + perDiem;
    const taxes = deductionsFor(salaryBase, bonus);
    const totalDeductions = taxes.inss + taxes.incomeTax + advance + others;
    const updateExtras = (values: Partial<Extras>) => {
        if (period) setExtrasByPeriod(current => ({ ...current, [period.start]: { ...extrasFor(period.start, current), ...values } }));
    };

    const openPdf = () => {
        if (!estimate || !period) return;
        // Linhas zeradas ficam de fora, como no holerite.
        const lines: PayPdfLine[] = [
            { label: 'Salário base', ref: '220h', earning: estimate.salary },
            { label: 'Periculosidade', ref: '30%', earning: estimate.hazard },
            { label: `Horas extras ${pay.overtime_rate}%`, ref: formatMinutesToHours(estimate.overtimeMinutes), earning: estimate.overtime },
            { label: `Horas extras ${pay.holiday_rate}%`, ref: formatMinutesToHours(estimate.holidayMinutes), earning: estimate.holiday },
            { label: 'Adicional noturno', ref: formatMinutesToHours(estimate.nightMinutes), earning: estimate.night },
            { label: 'DSR sobre as horas', earning: estimate.dsr },
            { label: 'Periculosidade sobre as horas', ref: '30%', earning: estimate.hazardOnExtras },
            { label: 'Gratificação', earning: gratification },
            { label: 'Prêmios', earning: bonus },
            { label: 'Diárias', earning: perDiem },
            { label: 'INSS', deduction: taxes.inss },
            { label: 'Imposto de renda', deduction: taxes.incomeTax },
            { label: 'Adiantamento', deduction: advance },
            { label: 'Outros descontos', deduction: others },
        ];
        try {
            setPdfUrl(buildPayPdf({
                month: payMonth(period),
                hoursPeriod: formatPeriodRange(period),
                lines: lines.filter(line => line.earning || line.deduction),
                gross,
                deductions: totalDeductions,
                salary: estimate.salary,
                salaryBase,
                fgts: taxes.fgts,
            }));
        } catch (error) {
            console.error('Erro ao gerar o PDF da estimativa:', error);
            toast({ title: 'Erro ao gerar o PDF', description: 'Verifique sua conexão e tente novamente.', variant: 'destructive' });
        }
    };

    const update = (values: Partial<PaySettings>) => setPay(current => ({ ...current, ...values }));

    const handleSave = async () => {
        if (!user || !period) return;
        if (!pay.salary) {
            toast({ title: 'Informe o salário', description: 'Digite o seu salário base para salvar.', variant: 'destructive' });
            return;
        }
        setSaving(true);
        const updated_at = new Date().toISOString();
        const results = await Promise.all([
            supabase.from('pay_settings').upsert({ ...pay, user_id: user.id, updated_at }, { onConflict: 'user_id' }),
            supabase.from('pay_extras').upsert(
                { user_id: user.id, period_start: period.start, gratification, bonus, per_diem: perDiem, advance, other_deductions: others, updated_at },
                { onConflict: 'user_id,period_start' },
            ),
        ]);
        const error = results.find(result => result.error)?.error;
        setSaving(false);
        if (error) {
            console.error('Erro ao salvar remuneração:', error);
            toast({ title: 'Erro ao salvar', description: 'Não foi possível salvar seus dados. Tente novamente.', variant: 'destructive' });
        } else {
            toast({ title: 'Salvo', description: 'Seus dados de remuneração foram guardados.' });
        }
    };

    const rateSelect = (label: string, value: number, options: number[], onChange: (value: number) => void) => (
        <label className={rowStyle}>
            <span className={labelStyle}>{label}</span>
            <select value={value} onChange={e => onChange(Number(e.target.value))} className={`${pillStyle} appearance-none text-center`}>
                {Array.from(new Set([...options, value])).sort((a, b) => a - b).map(rate => <option key={rate} value={rate}>{rate}%</option>)}
            </select>
        </label>
    );

    return (
        <div className="min-h-screen bg-background text-foreground font-sans">
            <ScreenHeader title="Estimativa de ganhos" onBack={() => navigate('/')} />

            <div className="mx-auto flex max-w-md flex-col gap-4 px-4 pt-4 pb-28 md:max-w-2xl">
                <label className={`${rowStyle} rounded-xl bg-white shadow-soft`}>
                    <span className={labelStyle}>
                        Mês do pagamento
                        {period && <span className="block text-xs text-muted-foreground">Horas extras de {formatPeriodRange(period)}</span>}
                    </span>
                    <span className="relative">
                        <select value={periodIndex} onChange={e => setPeriodIndex(Number(e.target.value))} className={`${pillStyle} appearance-none pr-8`}>
                            {periods.map((p, i) => (
                                <option key={p.start} value={i}>{payMonth(p)}</option>
                            ))}
                        </select>
                        <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                    </span>
                </label>

                {estimate && pay.salary > 0 ? (
                    <>
                        <div className="rounded-xl bg-navy-gradient px-4 py-4 text-center text-white">
                            <p className="text-xs text-primary-medium">{periodIndex === 0 ? 'Líquido estimado do mês, até agora' : 'Líquido estimado do mês'}</p>
                            <p className="text-2xl font-bold">{money(gross - totalDeductions)}</p>
                            <p className="text-xs text-accent">bruto de {money(gross)}, descontos de {money(totalDeductions)}</p>
                        </div>

                        <button type="button" onClick={openPdf} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-white text-sm font-semibold text-primary-dark shadow-soft active:scale-[0.98]">
                            <FileText className="h-4 w-4" />
                            Ver detalhes em PDF
                        </button>
                    </>
                ) : (
                    <p className="rounded-xl bg-white px-4 py-6 text-center text-sm text-muted-foreground shadow-soft">
                        Digite o seu salário base abaixo para ver quanto você deve receber no mês.
                    </p>
                )}

                <section>
                    <h2 className="px-4 mb-1.5 text-xs font-medium text-muted-foreground">Sua remuneração</h2>
                    <div className="bg-white rounded-xl shadow-soft divide-y divide-gray-100">
                        <MoneyField
                            label="Salário base"
                            value={salaryText}
                            onChange={text => { setSalaryText(text); update({ salary: parseMoney(text) }); }}
                        />
                        <div className={rowStyle}>
                            <span className={labelStyle}>Periculosidade (30%)</span>
                            <Toggle label="Periculosidade" checked={pay.hazard_pay} onChange={v => update({ hazard_pay: v })} />
                        </div>
                        <div className={rowStyle}>
                            <span className={labelStyle}>
                                Adicional noturno (20%)
                                <span className="block text-xs text-muted-foreground">A hora noturna reduzida já entra nas extras</span>
                            </span>
                            <Toggle label="Adicional noturno" checked={pay.night_premium} onChange={v => update({ night_premium: v })} />
                        </div>
                        {rateSelect('Hora extra comum', pay.overtime_rate, [50, 60, 70, 80, 100], v => update({ overtime_rate: v }))}
                        {rateSelect('Feriado e folga trabalhada', pay.holiday_rate, [100, 120, 150], v => update({ holiday_rate: v }))}
                    </div>
                </section>

                <section>
                    <h2 className="px-4 mb-1.5 text-xs font-medium text-muted-foreground">Valores deste mês</h2>
                    <div className="bg-white rounded-xl shadow-soft divide-y divide-gray-100">
                        <MoneyField label="Gratificação" detail="Repete todo mês, pode alterar" value={extras.gratification} onChange={v => updateExtras({ gratification: v })} />
                        <MoneyField label="Prêmios" detail="Desempenho, só paga imposto de renda" value={extras.bonus} onChange={v => updateExtras({ bonus: v })} />
                        <MoneyField label="Diárias" detail="Total do mês, repete e pode alterar" value={extras.perDiem} onChange={v => updateExtras({ perDiem: v })} />
                        <MoneyField label="Adiantamento" detail="O que já recebeu antes" value={extras.advance} onChange={v => updateExtras({ advance: v })} />
                        <MoneyField label="Outros descontos" detail="Vale, plano, sindicato, faltas" value={extras.others} onChange={v => updateExtras({ others: v })} />
                    </div>
                </section>

                <p className="flex items-start gap-1.5 px-4 text-xs text-muted-foreground">
                    <Info className="w-3.5 h-3.5 mt-px flex-shrink-0" />
                    Estimativa. INSS e imposto de renda pelas tabelas de {TAX_YEAR}, sem dependentes nem pensão alimentícia. Diárias não entram na base deles. Por causa da hora noturna reduzida, as horas daqui podem ser um pouco maiores que as das outras telas. Confira com o seu holerite.
                </p>
            </div>

            <PdfPreviewModal
                isOpen={!!pdfUrl}
                onClose={() => setPdfUrl('')}
                pdfUrl={pdfUrl}
                fileName={period ? `estimativa-${period.end.slice(0, 7)}.pdf` : 'estimativa.pdf'}
            />

            <div className="fixed bottom-0 inset-x-0 z-40 bg-background/95 px-4 pt-3 backdrop-blur" style={{ paddingBottom: 'calc(0.75rem + var(--safe-bottom))' }}>
                <button type="button" onClick={handleSave} disabled={saving} className="mx-auto block h-12 w-full max-w-md rounded-xl bg-primary text-sm font-bold text-white transition active:scale-[0.98] disabled:opacity-70 md:max-w-2xl">
                    {saving ? 'Salvando...' : 'Salvar'}
                </button>
            </div>
        </div>
    );
};

export default EarningsPage;
