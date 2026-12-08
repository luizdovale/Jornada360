
import React, { useState, useEffect, useRef } from 'react';
// @ts-ignore
import { useNavigate, useParams } from 'react-router-dom';
import { useJourneys } from '../contexts/JourneyContext';
import { useToast } from '../hooks/useToast';
import { Journey } from '../types';
import { formatMinutesToHours, getLocalDateString, getTripLabel } from '../lib/utils';
import DateField from '../components/ui/DateField';
import { ArrowLeft } from 'lucide-react';
import StatusBarTint from '../components/layout/StatusBarTint';

const DRAFT_KEY = 'jornada360_journey_draft';

const getTodayString = () => {
    return getLocalDateString();
};

const timeToMinutes = (timeString: string): number => {
    if (!timeString || !timeString.includes(':')) return 0;
    const [h, m] = timeString.split(':').map(Number);
    return h * 60 + m;
};

// Minutos entre dois horários, considerando a virada da meia-noite.
const minutesBetween = (start: string, end: string): number => {
    const diff = timeToMinutes(end) - timeToMinutes(start);
    return diff < 0 ? diff + 24 * 60 : diff;
};

type JourneyFormState = Omit<
    Journey,
    'id' | 'user_id' | 'rest_duration' | 'km_start' | 'km_end' | 'meal_start' | 'meal_end' | 'deliveries'
> & {
    rest_duration: number | string;
    km_start: number | string;
    km_end: number | string;
    deliveries: number | string;
    is_day_off: boolean;
    is_plantao: boolean;
    is_folga_trabalhada: boolean;
    no_meal: boolean;
    meal_start: string;
    meal_end: string;
};

const getEmptyForm = (): JourneyFormState => ({
    date: getTodayString(),
    start_at: '08:00',
    end_at: '17:00',
    meal_start: '12:00',
    meal_end: '13:00',
    meal_duration: 60,
    rest_duration: '',
    is_feriado: false,
    is_day_off: false,
    is_plantao: false,
    is_folga_trabalhada: false,
    no_meal: false,
    km_start: '',
    km_end: '',
    deliveries: '',
    rv_number: '',
    notes: '',
});

const journeyToForm = (journey: Journey): JourneyFormState => ({
    date: journey.date,
    start_at: journey.start_at,
    end_at: journey.end_at,
    meal_start: journey.meal_start || '12:00',
    meal_end: journey.meal_end || '13:00',
    meal_duration: journey.meal_duration,
    rest_duration: journey.rest_duration || '',
    is_feriado: journey.is_feriado,
    is_day_off: journey.is_day_off || false,
    is_plantao: journey.is_plantao || false,
    is_folga_trabalhada: journey.is_folga_trabalhada || false,
    no_meal: journey.meal_duration === 0,
    km_start: journey.km_start || '',
    km_end: journey.km_end || '',
    deliveries: journey.deliveries || '',
    rv_number: journey.rv_number || '',
    notes: journey.notes || '',
});

const isSameForm = (a: JourneyFormState, b: JourneyFormState): boolean =>
    (Object.keys(getEmptyForm()) as (keyof JourneyFormState)[]).every(key => String(a[key] ?? '') === String(b[key] ?? ''));

const readDraft = (key: string): any => {
    try {
        return JSON.parse(localStorage.getItem(key) || 'null');
    } catch (e) {
        console.error('Erro ao carregar rascunho', e);
        return null;
    }
};

// Linha de uma lista agrupada (estilo app nativo): nome à esquerda, valor à direita.
const rowStyle = 'flex items-center justify-between gap-3 min-h-[48px] px-4';
const pillStyle = 'h-8 w-[84px] min-w-0 appearance-none rounded-lg bg-primary-light text-center text-base font-medium text-primary-dark tabular-nums outline-none focus:ring-2 focus:ring-primary/30 [&::-webkit-date-and-time-value]:text-center [&::-webkit-calendar-picker-indicator]:hidden';
const valueStyle = 'flex-1 min-w-0 appearance-none bg-transparent text-right text-base text-primary-dark placeholder-gray-400 outline-none';

const Group: React.FC<{ title?: string; children: React.ReactNode }> = ({ title, children }) => (
    <section>
        {title && <h2 className="px-4 mb-1.5 text-xs font-medium text-muted-foreground">{title}</h2>}
        <div className="bg-white rounded-xl shadow-soft divide-y divide-gray-100">{children}</div>
    </section>
);

const Switch: React.FC<{ label: string; name: string; checked: boolean; onChange: (e: React.ChangeEvent<HTMLInputElement>) => void }> = ({ label, ...input }) => (
    <label className={`${rowStyle} cursor-pointer`}>
        <span className="text-sm text-primary-dark">{label}</span>
        <input type="checkbox" role="switch" className="peer sr-only" {...input} />
        <span aria-hidden="true" className="relative h-7 w-12 flex-shrink-0 rounded-full bg-gray-300 transition-colors peer-checked:bg-primary peer-focus-visible:ring-2 peer-focus-visible:ring-primary/40 after:absolute after:top-0.5 after:left-0.5 after:h-6 after:w-6 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-5" />
    </label>
);

const JourneyFormPage: React.FC = () => {
    const navigate = useNavigate();
    const { id } = useParams<{ id: string }>();
    const { addJourney, updateJourney, journeys, settings, settingsAt, loading: journeysLoading } = useJourneys();
    const { toast } = useToast();

    const isEditing = Boolean(id);
    const existingJourney = isEditing ? journeys.find(j => j.id === id) : undefined;

    // Rascunho: um para a jornada nova e um para cada jornada em edição.
    const draftKey = isEditing ? `${DRAFT_KEY}:${id}` : DRAFT_KEY;

    const [formData, setFormData] = useState<JourneyFormState>(() => ({ ...getEmptyForm(), ...(!isEditing ? readDraft(DRAFT_KEY) : null) }));
    const [draftRestored, setDraftRestored] = useState(() => !isEditing && Boolean(readDraft(DRAFT_KEY)));
    const [loading, setLoading] = useState(false);
    const [ready, setReady] = useState(false);

    // Valores sem alterações (formulário vazio ou jornada como está no banco).
    const baseline = useRef<JourneyFormState>(getEmptyForm());
    // Só grava rascunho depois que o usuário mexe em algo.
    const touched = useRef(draftRestored);

    // Carrega uma única vez: quando o app volta ao primeiro plano os dados são
    // buscados de novo, e isso não pode apagar o que está sendo preenchido.
    useEffect(() => {
        if (ready || journeysLoading) return;
        if (isEditing) {
            if (!existingJourney) {
                toast({ title: 'Erro', description: 'Jornada não encontrada.', variant: 'destructive' });
                navigate('/journeys');
                return;
            }
            baseline.current = journeyToForm(existingJourney);
            const draft = readDraft(draftKey);
            // Se a jornada mudou depois do rascunho (ex.: foi finalizada na tela inicial), vale o banco.
            const usable = Boolean(draft?.form && draft?.base && isSameForm(draft.base, baseline.current));
            setFormData(usable ? draft.form : baseline.current);
            setDraftRestored(usable);
            touched.current = usable;
        }
        setReady(true);
    }, [ready, journeysLoading, isEditing, existingJourney, draftKey, navigate, toast]);

    useEffect(() => {
        if (!ready || !touched.current) return;
        if (isSameForm(formData, baseline.current)) {
            localStorage.removeItem(draftKey);
        } else {
            localStorage.setItem(draftKey, JSON.stringify(isEditing ? { base: baseline.current, form: formData } : formData));
        }
    }, [formData, ready, draftKey, isEditing]);

    const discardDraft = () => {
        localStorage.removeItem(draftKey);
        touched.current = false;
        setFormData(isEditing ? baseline.current : getEmptyForm());
        setDraftRestored(false);
    };

    const handleChange = (e: any) => {
        const { name, value, type, checked } = e.target;
        touched.current = true;

        setFormData(prev => {
            let nextState = { ...prev, [name]: type === 'checkbox' ? checked : value };

            // Se marcar Folga, desmarca Plantão
            if (name === 'is_day_off' && checked) {
                nextState.is_plantao = false;
                nextState.is_folga_trabalhada = false;
            }

            // Se marcar Plantão, desmarca Folga mas MANTÉM Feriado se já estiver marcado
            if (name === 'is_plantao' && checked) {
                nextState.is_day_off = false;
                nextState.start_at = '13:00';
                nextState.end_at = '19:00';
            }

            return nextState;
        });
    };

    const dayType = formData.is_day_off ? 'folga' : formData.is_plantao ? 'plantao' : 'trabalho';

    const selectDayType = (type: typeof dayType) => {
        if (type === dayType) return;
        touched.current = true;
        if (type === 'trabalho') {
            setFormData(prev => ({ ...prev, is_day_off: false, is_plantao: false }));
        } else {
            const name = type === 'folga' ? 'is_day_off' : 'is_plantao';
            handleChange({ target: { name, type: 'checkbox', checked: true } });
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        let calculatedMealDuration = minutesBetween(formData.meal_start, formData.meal_end);

        const hideDetails = formData.is_day_off || formData.is_plantao;

        const journeyDuration = minutesBetween(formData.start_at, formData.end_at);

        const isNoMeal = formData.no_meal || (!formData.meal_start && !formData.meal_end);

        if (isNoMeal && !hideDetails) {
            calculatedMealDuration = 0;
            if (journeyDuration >= 360) {
                toast({ title: 'Aviso', description: 'Sua jornada ultrapassou 6 horas. É recomendada uma pausa mínima de 60 minutos para refeição.', variant: 'default' });
            }
        }

        const { no_meal, ...restFormData } = formData;

        const dataToSave = {
            ...restFormData,
            meal_duration: hideDetails || isNoMeal ? 0 : calculatedMealDuration,
            rest_duration: hideDetails ? 0 : (formData.rest_duration ? Number(formData.rest_duration) : 0),
            km_start: hideDetails ? 0 : (formData.km_start ? Number(formData.km_start) : 0),
            km_end: hideDetails ? 0 : (formData.km_end ? Number(formData.km_end) : 0),
            deliveries: formData.deliveries ? Number(formData.deliveries) : 0,
            rv_number: hideDetails ? '' : formData.rv_number,
            meal_start: hideDetails || isNoMeal ? '00:00' : formData.meal_start,
            meal_end: hideDetails || isNoMeal ? '00:00' : formData.meal_end,
        };

        if (formData.is_day_off) {
            dataToSave.start_at = '00:00';
            dataToSave.end_at = '00:00';
        }

        let success;
        if (isEditing && id) {
            success = await updateJourney({ ...dataToSave, id, user_id: existingJourney!.user_id } as any);
        } else {
            success = await addJourney(dataToSave as any);
        }

        if (success) {
            localStorage.removeItem(draftKey);
            navigate('/journeys');
        }
        setLoading(false);
    };

    // Voltar mantém o rascunho; para apagar existe o "Descartar".
    const handleBack = () => navigate('/journeys');

    if (!ready) return <div className="p-6 text-center">Carregando...</div>;

    const isWork = dayType === 'trabalho';
    const hasMeal = !formData.no_meal && Boolean(formData.meal_start || formData.meal_end);
    const totalMinutes = minutesBetween(formData.start_at, formData.end_at)
        - (isWork && hasMeal ? minutesBetween(formData.meal_start, formData.meal_end) : 0)
        - (isWork ? Number(formData.rest_duration) || 0 : 0);
    const saveLabel = formData.is_day_off ? 'Salvar folga' : `Salvar jornada · ${formatMinutesToHours(Math.max(0, totalMinutes))}`;
    const tripLabel = getTripLabel(settingsAt && formData.date ? settingsAt(formData.date) : settings);

    return (
        <div className="min-h-screen bg-background text-foreground font-sans">
            <StatusBarTint />

            <header className="sticky z-30 bg-primary text-white" style={{ top: 'env(safe-area-inset-top)' }}>
                <div className="relative mx-auto flex h-14 max-w-md items-center justify-center px-2 md:max-w-2xl">
                    <button type="button" onClick={handleBack} aria-label="Voltar" className="absolute left-2 flex h-11 w-11 items-center justify-center rounded-full active:bg-white/10">
                        <ArrowLeft className="w-5 h-5" />
                    </button>
                    <h1 className="text-base font-semibold">{isEditing ? 'Editar jornada' : 'Nova jornada'}</h1>
                </div>
            </header>

            <form id="journey-form" onSubmit={handleSubmit} className="mx-auto flex max-w-md flex-col gap-4 px-4 pt-4 pb-28 md:max-w-2xl">
                {draftRestored && (
                    <div className="flex items-center justify-between gap-3 rounded-xl bg-primary-light px-4 py-2.5">
                        <span className="text-xs font-medium text-primary">Rascunho restaurado</span>
                        <button
                            type="button"
                            onClick={discardDraft}
                            className="text-xs font-bold text-primary"
                        >
                            Descartar
                        </button>
                    </div>
                )}

                <div role="group" aria-label="Tipo do dia" className="flex rounded-xl bg-gray-200/70 p-1">
                    {([['trabalho', 'Trabalho'], ['plantao', 'Plantão'], ['folga', 'Folga']] as const).map(([type, label]) => (
                        <button
                            key={type}
                            type="button"
                            aria-pressed={dayType === type}
                            onClick={() => selectDayType(type)}
                            className={`h-9 flex-1 rounded-lg text-sm transition-colors ${dayType === type ? 'bg-primary font-semibold text-white shadow' : 'text-muted-foreground'}`}
                        >
                            {label}
                        </button>
                    ))}
                </div>

                <Group>
                    <div className={rowStyle}>
                        <label htmlFor="journey_date" className="text-sm text-primary-dark">Data</label>
                        <DateField
                            id="journey_date"
                            name="date"
                            value={formData.date}
                            onChange={value => handleChange({ target: { name: 'date', value, type: 'date' } })}
                            required
                            boxClassName="h-8 px-3 rounded-lg bg-primary-light text-base font-medium"
                            iconClassName="hidden"
                        />
                    </div>
                    <Switch label="Feriado" name="is_feriado" checked={formData.is_feriado} onChange={handleChange} />
                    {!formData.is_day_off && (
                        <Switch label="Folga trabalhada" name="is_folga_trabalhada" checked={formData.is_folga_trabalhada} onChange={handleChange} />
                    )}
                </Group>

                {!formData.is_day_off && (
                    <Group title="Horários">
                        <label className={rowStyle}>
                            <span className="text-sm text-primary-dark">Início</span>
                            <input type="time" name="start_at" value={formData.start_at} onChange={handleChange} required className={pillStyle} />
                        </label>
                        <label className={rowStyle}>
                            <span className="text-sm text-primary-dark">Fim</span>
                            <input type="time" name="end_at" value={formData.end_at} onChange={handleChange} required className={pillStyle} />
                        </label>
                    </Group>
                )}

                {isWork && (
                    <Group title="Pausas">
                        <Switch
                            label="Refeição"
                            name="no_meal"
                            checked={!formData.no_meal}
                            onChange={e => handleChange({ target: { name: 'no_meal', type: 'checkbox', checked: !e.target.checked } })}
                        />
                        {!formData.no_meal && (
                            <div className={rowStyle}>
                                <span className="text-sm text-primary-dark">Início e fim</span>
                                <div className="flex gap-2">
                                    <input type="time" name="meal_start" aria-label="Início da refeição" value={formData.meal_start} onChange={handleChange} className={pillStyle} />
                                    <input type="time" name="meal_end" aria-label="Fim da refeição" value={formData.meal_end} onChange={handleChange} className={pillStyle} />
                                </div>
                            </div>
                        )}
                        <label className={rowStyle}>
                            <span className="text-sm text-primary-dark whitespace-nowrap">Descanso extra (min)</span>
                            <input type="number" inputMode="numeric" name="rest_duration" value={formData.rest_duration} onChange={handleChange} className={valueStyle} placeholder="0" />
                        </label>
                    </Group>
                )}

                {!formData.is_day_off && (
                    <Group title="Viagem">
                        {isWork && settings?.km_enabled && (
                            <>
                                <label className={rowStyle}>
                                    <span className="text-sm text-primary-dark whitespace-nowrap">KM inicial</span>
                                    <input type="number" inputMode="decimal" step="0.1" name="km_start" value={formData.km_start} onChange={handleChange} className={valueStyle} placeholder="Opcional" />
                                </label>
                                <label className={rowStyle}>
                                    <span className="text-sm text-primary-dark whitespace-nowrap">KM final</span>
                                    <input type="number" inputMode="decimal" step="0.1" name="km_end" value={formData.km_end} onChange={handleChange} className={valueStyle} placeholder="Opcional" />
                                </label>
                            </>
                        )}
                        <label className={rowStyle}>
                            <span className="text-sm text-primary-dark whitespace-nowrap">Entregas</span>
                            <input type="number" inputMode="numeric" name="deliveries" value={formData.deliveries} onChange={handleChange} className={valueStyle} placeholder="0" />
                        </label>
                        {isWork && (
                            <label className={rowStyle}>
                                <span className="text-sm text-primary-dark whitespace-nowrap">Nº do {tripLabel}</span>
                                <input type="text" name="rv_number" value={formData.rv_number} onChange={handleChange} className={valueStyle} placeholder="Opcional" />
                            </label>
                        )}
                    </Group>
                )}

                <Group title="Observações">
                    <textarea
                        name="notes"
                        aria-label="Observações"
                        value={formData.notes}
                        onChange={handleChange}
                        rows={3}
                        className="block w-full resize-none rounded-xl bg-transparent px-4 py-3 text-base text-primary-dark placeholder-gray-400 outline-none"
                        placeholder="Observações sobre o dia..."
                    />
                </Group>
            </form>

            <div
                className="fixed bottom-0 inset-x-0 z-40 bg-background/95 px-4 pt-3 backdrop-blur"
                style={{ paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom))' }}
            >
                <button type="submit" form="journey-form" disabled={loading} className="mx-auto block h-12 w-full max-w-md rounded-xl bg-primary text-sm font-bold text-white transition active:scale-[0.98] disabled:opacity-70 md:max-w-2xl">
                    {loading ? 'Salvando...' : saveLabel}
                </button>
            </div>
        </div>
    );
};

export default JourneyFormPage;
