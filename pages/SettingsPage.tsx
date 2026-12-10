
import React, { useState, useEffect, useMemo } from 'react';
// @ts-ignore
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useJourneys } from '../contexts/JourneyContext';
import { useToast } from '../hooks/useToast';
import { useAuth } from '../contexts/AuthContext';
import AccountSettings from '../components/settings/AccountSettings';
import { photoOf } from '../lib/googleAuth';
import { Settings, SettingsVersion } from '../types';
import { getLocalDateString, formatMinutesToHours, getTripLabel, DEFAULT_TRIP_LABEL, SETTINGS_BASELINE_DATE } from '../lib/utils';
import ConfirmationModal from '../components/ui/ConfirmationModal';
import TripLabelPicker from '../components/ui/TripLabelPicker';
import DateField from '../components/ui/DateField';
import ScreenHeader from '../components/layout/ScreenHeader';
import { ChevronDown, Trash2 } from 'lucide-react';

type FormData = Omit<Settings, 'id' | 'user_id'>;

// Valores como são gravados: números, textos sem espaços nas pontas e o nome
// padrão do registro ("RV") guardado como vazio.
const normalizeVersioned = (data: Partial<FormData>) => ({
    jornada_base: Number(data.jornada_base),
    month_start_day: Number(data.month_start_day),
    escala_pattern: data.escala_pattern,
    escala_start_date: data.escala_start_date || null,
    company_name: data.company_name?.trim() || null,
    trip_label: data.trip_label?.trim() && data.trip_label.trim() !== DEFAULT_TRIP_LABEL ? data.trip_label.trim() : null,
});

const formatDate = (date: string) => new Date(date + 'T00:00:00').toLocaleDateString('pt-BR');

const describeVersion = (v: SettingsVersion) => [
    `Jornada ${formatMinutesToHours(v.jornada_base)}`,
    `dia contábil ${v.month_start_day}`,
    `escala ${v.escala_pattern}`,
    getTripLabel(v),
    v.company_name ? v.company_name : null,
].filter(Boolean).join(' · ');

// Linha de uma lista agrupada, no mesmo padrão das telas de jornada e relatórios.
const rowStyle = 'flex items-center justify-between gap-3 min-h-[48px] px-4';
const labelStyle = 'text-sm text-primary-dark whitespace-nowrap';
const pillStyle = 'h-8 rounded-lg bg-primary-light text-base font-medium text-primary-dark outline-none focus:ring-2 focus:ring-primary/30';

const Group: React.FC<{ title?: string; hint?: string; children: React.ReactNode }> = ({ title, hint, children }) => (
    <section>
        {title && <h2 className="px-4 mb-1.5 text-xs font-medium text-muted-foreground">{title}</h2>}
        <div className="bg-white rounded-xl shadow-soft divide-y divide-gray-100">{children}</div>
        {hint && <p className="px-4 mt-1.5 text-xs text-muted-foreground">{hint}</p>}
    </section>
);

const TABS = [{ key: 'jornada', label: 'Jornada' }, { key: 'conta', label: 'Minha conta' }] as const;

// Quem está usando o app, no topo das duas abas.
const ProfileCard: React.FC = () => {
    const { user } = useAuth();
    const name: string = user?.user_metadata?.nome?.trim() || '';
    const photo = photoOf(user);
    const initials = name.split(/\s+/).filter(Boolean)
        .filter((_, i, words) => i === 0 || i === words.length - 1)
        .map(word => word[0].toUpperCase())
        .join('') || (user?.email?.[0] || '?').toUpperCase();

    return (
        <div className="flex items-center gap-3 rounded-xl bg-white px-4 py-3 shadow-soft">
            <div aria-hidden="true" className="flex h-12 w-12 flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary text-base font-semibold text-white">
                {photo ? <img src={photo} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" /> : initials}
            </div>
            <div className="min-w-0">
                <p className="truncate text-base font-semibold text-primary-dark">{name || 'Sem nome'}</p>
                <p className="truncate text-sm text-gray-400">{user?.email}</p>
            </div>
        </div>
    );
};

const SettingsPage: React.FC = () => {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const tab = searchParams.get('aba') === 'conta' ? 'conta' : 'jornada';
    const { settings, settingsVersions, saveSettings, deleteSettingsVersion, loading: contextLoading } = useJourneys();
    const { toast } = useToast();
    const [formData, setFormData] = useState<FormData>({
        jornada_base: 480,
        km_enabled: true,
        month_start_day: 21,
        escala_pattern: '6x1',
        escala_start_date: getLocalDateString(),
        company_name: '',
        trip_label: '',
    });
    const [effectiveFrom, setEffectiveFrom] = useState(getLocalDateString());
    const [loading, setLoading] = useState(false);
    const [versionToDelete, setVersionToDelete] = useState<SettingsVersion | null>(null);
    const [showHistory, setShowHistory] = useState(false);

    // Quando o app volta ao primeiro plano os dados são buscados de novo; o
    // formulário só é recarregado se o que está salvo realmente mudou, para não
    // apagar o que o usuário está editando.
    const savedKey = settings ? JSON.stringify([settings.km_enabled, normalizeVersioned(settings)]) : '';

    useEffect(() => {
        if (settings) {
            setFormData({
                jornada_base: settings.jornada_base,
                km_enabled: settings.km_enabled,
                month_start_day: settings.month_start_day,
                escala_pattern: settings.escala_pattern,
                escala_start_date: settings.escala_start_date || getLocalDateString(),
                company_name: settings.company_name || '',
                trip_label: settings.trip_label || '',
            });
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [savedKey]);

    // Mudou algo que afeta cálculos, períodos ou relatórios? Então pergunta a
    // partir de quando vale, para não mexer nos dias anteriores.
    const versionedChanged = useMemo(() => {
        if (!settings) return false;
        return JSON.stringify(normalizeVersioned(formData)) !== JSON.stringify(normalizeVersioned(settings));
    }, [formData, settings]);

    const laterVersion = useMemo(
        () => settingsVersions.find(v => v.effective_from > effectiveFrom && v.effective_from > SETTINGS_BASELINE_DATE),
        [settingsVersions, effectiveFrom]
    );

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value, type } = e.target;
        if (type === 'checkbox') {
            const { checked } = e.target as HTMLInputElement;
            setFormData(prev => ({ ...prev, [name]: checked }));
        } else {
            setFormData(prev => ({ ...prev, [name]: value }));
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!formData.escala_start_date) {
            toast({ title: "Campo obrigatório", description: "Por favor, informe o primeiro dia da sua escala.", variant: 'destructive' });
            return;
        }
        if (versionedChanged && !effectiveFrom) {
            toast({ title: "Campo obrigatório", description: "Informe a partir de quando as alterações valem.", variant: 'destructive' });
            return;
        }
        setLoading(true);
        const dataToSave = {
            ...formData,
            ...normalizeVersioned(formData),
        } as FormData;
        const success = await saveSettings(dataToSave, effectiveFrom);
        if (success) {
            // Navega para a home após salvar com sucesso
            navigate('/');
        }
        setLoading(false);
    };

    const handleConfirmDelete = async () => {
        if (versionToDelete?.id) await deleteSettingsVersion(versionToDelete.id);
        setVersionToDelete(null);
    };

    const today = getLocalDateString();
    const history = [...settingsVersions].reverse();
    const selectStyle = `${pillStyle} appearance-none pl-3 pr-8`;
    const chevron = <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />;
    const dateBox = 'h-8 px-3 rounded-lg bg-primary-light text-base font-medium';

    return (
        <div className="min-h-screen bg-background text-foreground font-sans">
            <ConfirmationModal
                isOpen={!!versionToDelete}
                onClose={() => setVersionToDelete(null)}
                onConfirm={handleConfirmDelete}
                title="Remover alteração"
                message={versionToDelete
                    ? `Os dias a partir de ${formatDate(versionToDelete.effective_from)} voltarão a usar as configurações anteriores. Deseja continuar?`
                    : ''}
                confirmText="Remover"
            />

            <ScreenHeader title="Configurações" onBack={() => navigate('/')} />

            <div className="mx-auto flex max-w-md flex-col gap-4 px-4 pt-4 pb-28 md:max-w-2xl">
                <ProfileCard />

                <div role="tablist" aria-label="Seções das configurações" className="grid grid-cols-2 gap-1 rounded-xl bg-primary-light p-1">
                    {TABS.map(t => (
                        <button
                            key={t.key}
                            type="button"
                            role="tab"
                            aria-selected={tab === t.key}
                            // replace: o botão voltar sai da tela, sem passar pelas abas.
                            onClick={() => setSearchParams(t.key === 'conta' ? { aba: 'conta' } : {}, { replace: true })}
                            className={`h-9 rounded-lg text-sm font-semibold transition ${tab === t.key ? 'bg-white text-primary-dark shadow-soft' : 'text-primary-dark/60'}`}
                        >
                            {t.label}
                        </button>
                    ))}
                </div>

                {/* As duas abas ficam montadas: trocar de aba não apaga o que foi digitado. */}
                <div role="tabpanel" hidden={tab !== 'conta'}>
                    <AccountSettings />
                </div>

                <div role="tabpanel" hidden={tab !== 'jornada'} className={tab === 'jornada' ? 'flex flex-col gap-4' : undefined}>
                {contextLoading && !settings ? (
                    <p className="p-6 text-center text-sm">Carregando configurações...</p>
                ) : (<>
                <form id="settings-form" onSubmit={handleSubmit} className="flex flex-col gap-4">
                    <Group title="Empresa" hint="O nome aparece no cabeçalho dos relatórios. O registro de viagem aparece nas jornadas e nos relatórios.">
                        <label className={rowStyle}>
                            <span className={labelStyle}>Nome</span>
                            <input
                                type="text"
                                name="company_name"
                                maxLength={80}
                                placeholder="Opcional"
                                value={formData.company_name || ''}
                                onChange={handleChange}
                                className="flex-1 min-w-0 bg-transparent text-right text-base text-primary-dark placeholder-gray-400 outline-none"
                            />
                        </label>
                        <div className="px-4 py-3">
                            <p className="mb-2 text-sm text-primary-dark">Registro de viagem</p>
                            {/* key: recria o seletor quando as configurações carregam, para abrir já em "Outro" se for o caso */}
                            <TripLabelPicker
                                key={settings?.trip_label ?? 'default'}
                                variant="solid"
                                value={formData.trip_label || ''}
                                onChange={value => setFormData(prev => ({ ...prev, trip_label: value }))}
                            />
                        </div>
                    </Group>

                    <Group title="Jornada">
                        <div className={rowStyle}>
                            <label htmlFor="jornada_base" className={labelStyle}>Jornada diária</label>
                            <div className="relative">
                                <select id="jornada_base" name="jornada_base" value={formData.jornada_base} onChange={handleChange} className={selectStyle}>
                                    <option value="480">8h 00m</option>
                                    <option value="440">7h 20m</option>
                                </select>
                                {chevron}
                            </div>
                        </div>
                        <label className={rowStyle}>
                            <span className={labelStyle}>Primeiro dia contábil</span>
                            <input type="number" inputMode="numeric" name="month_start_day" min="1" max="31" value={formData.month_start_day} onChange={handleChange} className={`${pillStyle} w-16 text-center`} />
                        </label>
                    </Group>

                    <Group title="Escala" hint="Primeiro dia: seu primeiro dia de trabalho no ciclo da escala.">
                        <div className={rowStyle}>
                            <label htmlFor="escala_pattern" className={labelStyle}>Padrão</label>
                            <div className="relative">
                                <select id="escala_pattern" name="escala_pattern" value={formData.escala_pattern} onChange={handleChange} className={selectStyle}>
                                    <option value="6x1">6x1</option>
                                    <option value="6x2">6x2</option>
                                    <option value="5x2">5x2</option>
                                    <option value="4x2">4x2</option>
                                    <option value="12x36">12x36</option>
                                </select>
                                {chevron}
                            </div>
                        </div>
                        <div className={rowStyle}>
                            <label htmlFor="escala_start_date" className={labelStyle}>Primeiro dia</label>
                            <DateField
                                id="escala_start_date"
                                name="escala_start_date"
                                value={formData.escala_start_date || ''}
                                onChange={value => setFormData(prev => ({ ...prev, escala_start_date: value }))}
                                required
                                boxClassName={dateBox}
                                iconClassName="hidden"
                            />
                        </div>
                    </Group>

                    <Group hint="Permite registrar a quilometragem inicial e final.">
                        <label className={`${rowStyle} cursor-pointer`}>
                            <span className={labelStyle}>Controle de KM</span>
                            <input type="checkbox" role="switch" name="km_enabled" checked={formData.km_enabled} onChange={handleChange} className="peer sr-only" />
                            <span aria-hidden="true" className="relative h-7 w-12 flex-shrink-0 rounded-full bg-gray-300 transition-colors peer-checked:bg-primary peer-focus-visible:ring-2 peer-focus-visible:ring-primary/40 after:absolute after:top-0.5 after:left-0.5 after:h-6 after:w-6 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-5" />
                        </label>
                    </Group>

                    {versionedChanged && (
                        <div className="rounded-xl bg-amber-50 border border-amber-200 pb-3">
                            <div className={rowStyle}>
                                <label htmlFor="effective_from" className="text-sm font-semibold text-amber-900">Vale a partir de</label>
                                <DateField id="effective_from" value={effectiveFrom} onChange={setEffectiveFrom} required boxClassName="h-8 px-3 rounded-lg bg-white text-base font-medium" iconClassName="hidden" />
                            </div>
                            <div className="px-4 space-y-1 text-xs text-amber-800">
                                <p>Os dias anteriores continuam com as configurações de antes: horas extras, períodos, escala e relatórios já lançados não mudam.</p>
                                {effectiveFrom > today && <p>Até lá, continuam valendo as configurações atuais.</p>}
                                {laterVersion && (
                                    <p>Já existe uma alteração a partir de {formatDate(laterVersion.effective_from)}; ela continua valendo a partir dessa data.</p>
                                )}
                            </div>
                        </div>
                    )}
                </form>

                {history.length > 1 && (
                    <Group>
                        <button type="button" onClick={() => setShowHistory(v => !v)} aria-expanded={showHistory} className={`${rowStyle} w-full`}>
                            <span className={labelStyle}>Histórico de alterações</span>
                            <span className="flex items-center gap-1 text-sm text-muted-foreground">
                                {history.length}
                                <ChevronDown className={`w-4 h-4 transition-transform ${showHistory ? 'rotate-180' : ''}`} />
                            </span>
                        </button>
                        {showHistory && history.map(v => {
                            const isBaseline = v.effective_from <= SETTINGS_BASELINE_DATE;
                            return (
                                <div key={v.id ?? v.effective_from} className="px-4 py-3 flex items-start justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="text-sm font-semibold text-primary-dark">
                                            {isBaseline ? 'Configuração inicial' : `A partir de ${formatDate(v.effective_from)}`}
                                            {!isBaseline && v.effective_from > today && <span className="ml-2 text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-700">AGENDADA</span>}
                                        </p>
                                        <p className="text-xs text-gray-500 break-words">{describeVersion(v)}</p>
                                    </div>
                                    {!isBaseline && (
                                        <button
                                            type="button"
                                            onClick={() => setVersionToDelete(v)}
                                            className="p-2 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 flex-shrink-0"
                                            aria-label={`Remover alteração de ${formatDate(v.effective_from)}`}
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    )}
                                </div>
                            );
                        })}
                    </Group>
                )}

            <div
                className="fixed bottom-0 inset-x-0 z-40 bg-background/95 px-4 pt-3 backdrop-blur"
                style={{ paddingBottom: 'calc(0.75rem + var(--safe-bottom))' }}
            >
                <button type="submit" form="settings-form" disabled={loading} className="mx-auto block h-12 w-full max-w-md rounded-xl bg-primary text-sm font-bold text-white transition active:scale-[0.98] disabled:opacity-70 md:max-w-2xl">
                    {loading ? 'Salvando...' : 'Salvar'}
                </button>
            </div>
                </>)}
                </div>
            </div>
        </div>
    );
};

export default SettingsPage;
