
import React, { useState, useEffect, useCallback } from 'react';
// @ts-ignore
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabaseClient';
import { useToast } from '../hooks/useToast';
import { Check, Loader2, CreditCard, QrCode, ExternalLink } from 'lucide-react';
import ScreenHeader from '../components/layout/ScreenHeader';
import ConfirmationModal from '../components/ui/ConfirmationModal';

type Interval = 'monthly' | 'yearly';
type Method = 'card' | 'pix';

const PLANS: Record<Interval, { label: string; price: string; suffix: string; note: string }> = {
    yearly: { label: 'Anual', price: 'R$ 99,90', suffix: '/ano', note: '2 meses grátis' },
    monthly: { label: 'Mensal', price: 'R$ 9,90', suffix: '/mês', note: 'cobrado todo mês' },
};

const FEATURES = [
    'Relatórios em PDF ilimitados',
    'Calendário de escala completo, sem limite de meses',
    'Suporte prioritário',
];

// Linha de uma lista agrupada, no mesmo padrão das outras telas.
const rowStyle = 'flex items-center justify-between gap-3 min-h-[48px] px-4 text-sm text-primary-dark';
const groupStyle = 'bg-white rounded-xl shadow-soft divide-y divide-gray-100';
const titleStyle = 'px-4 mb-1.5 text-xs font-medium text-muted-foreground';

const formatDate = (iso: string) => new Date(iso).toLocaleDateString('pt-BR');
const formatDay = (ymd: string) => new Date(ymd + 'T00:00:00').toLocaleDateString('pt-BR');

// current_period_end do Asaas é o fim do dia do próximo vencimento; o
// vencimento em si é o dia anterior a esse instante.
const nextChargeDate = (periodEnd: string) => new Date(new Date(periodEnd).getTime() - 1).toLocaleDateString('pt-BR');

const formatCpf = (value: string) => {
    const d = value.replace(/\D/g, '').slice(0, 11);
    return d
        .replace(/^(\d{3})(\d)/, '$1.$2')
        .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
        .replace(/\.(\d{3})(\d{1,2})$/, '.$1-$2');
};

const isValidCpf = (raw: string) => {
    const cpf = raw.replace(/\D/g, '');
    if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
    for (const len of [9, 10]) {
        let sum = 0;
        for (let i = 0; i < len; i++) sum += Number(cpf[i]) * (len + 1 - i);
        if (((sum * 10) % 11) % 10 !== Number(cpf[len])) return false;
    }
    return true;
};

// Em erro HTTP o corpo (com a mensagem da function) vem em error.context.
const functionErrorMessage = async (error: any, fallback: string) => {
    const body = await error?.context?.json?.().catch(() => null);
    return body?.error || fallback;
};

// Abre a fatura do Asaas. No app (Capacitor) abre no navegador do aparelho;
// ao voltar, a tela confere o pagamento sozinha.
const openInvoice = (url: string) => {
    const win = window.open(url, '_blank');
    if (!win) window.location.href = url;
};

const SubscriptionPageAsaas: React.FC = () => {
    // Nesta tela "PRO" é o que vem da assinatura; a cortesia aparece só como aviso.
    const { isPaidPro: isPro, courtesyUntil, proUntil, subscription, refreshSubscription } = useAuth();
    const { toast } = useToast();
    const navigate = useNavigate();
    const [interval, setInterval] = useState<Interval>('yearly');
    const [method, setMethod] = useState<Method>('card');
    const [cpf, setCpf] = useState('');
    const [cpfError, setCpfError] = useState('');
    const [loading, setLoading] = useState(false);
    const [openInvoiceUrl, setOpenInvoiceUrl] = useState<string | null>(null);
    const [openDueDate, setOpenDueDate] = useState<string | null>(null);
    const [changingMethod, setChangingMethod] = useState(false);
    const [confirmCancel, setConfirmCancel] = useState(false);
    const [canceling, setCanceling] = useState(false);

    // Assinatura antiga do Mercado Pago (cartão) ou PRO liberado manualmente.
    const isLegacyPro = isPro && subscription?.provider !== 'asaas' && subscription?.payment_method !== 'pix';
    const asaasActive = subscription?.provider === 'asaas' && !!subscription.asaas_subscription_id && !subscription.canceled_at;
    const needsCpf = !subscription?.asaas_customer_id;

    // Confere no Asaas o status real (o webhook pode atrasar) e atualiza o app.
    const sync = useCallback(async () => {
        try {
            const { data } = await supabase.functions.invoke('asaas-subscription', { body: { action: 'sync' } });
            setOpenInvoiceUrl(data?.open_invoice_url ?? null);
            setOpenDueDate(data?.open_due_date ?? null);
            await refreshSubscription();
        } catch (e) {
            console.error('Erro ao sincronizar assinatura:', e);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Ao abrir a tela e ao voltar da fatura (o app volta ao primeiro plano).
    useEffect(() => {
        sync();
        const onVisible = () => { if (document.visibilityState === 'visible') sync(); };
        document.addEventListener('visibilitychange', onVisible);
        return () => document.removeEventListener('visibilitychange', onVisible);
    }, [sync]);

    // Com assinatura em andamento no Asaas, o card mostra o plano assinado.
    // Quem vai assinar (inclusive após cancelar) sempre começa no anual.
    useEffect(() => {
        setInterval(asaasActive && subscription?.billing_interval ? subscription.billing_interval : 'yearly');
    }, [asaasActive, subscription?.billing_interval]);

    const handleSubscribe = async () => {
        if (needsCpf && !isValidCpf(cpf)) {
            setCpfError('Informe um CPF válido.');
            // O botão fica fixo no rodapé: leva a tela até o campo com erro.
            document.getElementById('sub_cpf')?.focus();
            return;
        }
        setLoading(true);
        try {
            const { data, error } = await supabase.functions.invoke('asaas-subscription', {
                body: { action: 'create', interval, billingType: method === 'pix' ? 'PIX' : 'CREDIT_CARD', cpf },
            });
            if (error || !data?.subscription_id) {
                throw new Error(await functionErrorMessage(error, 'Não foi possível iniciar a assinatura.'));
            }

            setChangingMethod(false);
            await refreshSubscription();
            if (data.invoice_url) {
                setOpenInvoiceUrl(data.invoice_url);
                openInvoice(data.invoice_url);
            } else {
                toast({
                    title: 'Assinatura criada',
                    description: `A primeira cobrança vence em ${formatDay(data.next_due_date)} e chega no seu e-mail.`,
                });
            }
        } catch (e: any) {
            toast({ title: 'Erro ao assinar', description: e.message || 'Tente novamente em instantes.', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    const handleCancel = async () => {
        setConfirmCancel(false);
        setCanceling(true);
        try {
            const { data, error } = await supabase.functions.invoke('asaas-subscription', { body: { action: 'cancel' } });
            if (error || !data?.canceled) {
                throw new Error(await functionErrorMessage(error, 'Não foi possível cancelar.'));
            }
            await refreshSubscription();
            setOpenInvoiceUrl(null);
            toast({
                title: 'Assinatura cancelada',
                description: data.pro_until ? `Seu PRO continua até ${formatDate(data.pro_until)}.` : 'Nenhuma nova cobrança será feita.',
            });
        } catch (e: any) {
            toast({ title: 'Erro ao cancelar', description: e.message, variant: 'destructive' });
        } finally {
            setCanceling(false);
        }
    };

    const plan = PLANS[interval];
    const showSubscribeForm = !isLegacyPro && (!asaasActive || changingMethod);
    const isCard = subscription?.payment_method === 'card';

    const methodRow = (value: Method, Icon: any, title: string, subtitle: string) => (
        <button type="button" onClick={() => setMethod(value)} aria-pressed={method === value} className="flex w-full items-center gap-3 px-4 py-2.5 text-left">
            <Icon className="w-5 h-5 flex-shrink-0 text-primary-dark" />
            <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-primary-dark">{title}</span>
                <span className="block text-xs text-muted-foreground">{subtitle}</span>
            </span>
            <Check className={`w-5 h-5 flex-shrink-0 text-primary ${method === value ? '' : 'invisible'}`} />
        </button>
    );

    const renderSubscribeForm = () => (
        <>
            {proUntil && (
                <div className="p-3 rounded-xl bg-green-50 text-green-800 text-xs text-center">
                    Você é PRO até <strong>{formatDate(proUntil)}</strong>.
                    <br />Assinando agora, a primeira cobrança só acontece nessa data.
                </div>
            )}

            <section>
                <h2 className={titleStyle}>Plano</h2>
                {/* O anual é o plano recomendado (paga uma vez por ano e a taxa pesa menos). */}
                <div className="grid grid-cols-2 gap-3">
                    {(Object.keys(PLANS) as Interval[]).map(key => (
                        <button
                            key={key}
                            type="button"
                            onClick={() => setInterval(key)}
                            aria-pressed={interval === key}
                            className={`rounded-xl border-2 bg-white p-3 text-left shadow-soft ${interval === key ? 'border-primary' : 'border-white'}`}
                        >
                            <span className="block text-xs text-muted-foreground">{PLANS[key].label}</span>
                            <span className="block text-xl font-bold text-primary-dark">{PLANS[key].price}</span>
                            <span className={`block text-xs ${key === 'yearly' ? 'font-semibold text-green-700' : 'text-muted-foreground'}`}>{PLANS[key].note}</span>
                        </button>
                    ))}
                </div>
            </section>

            <section>
                <h2 className={titleStyle}>Forma de pagamento</h2>
                <div className={groupStyle}>
                    {methodRow('card', CreditCard, 'Cartão', 'Cobrado automaticamente a cada período')}
                    {methodRow('pix', QrCode, 'Pix', 'Cobrança enviada por e-mail a cada período')}
                </div>
            </section>

            {needsCpf && (
                <div>
                    <div className={`bg-white rounded-xl shadow-soft ${cpfError ? 'ring-1 ring-red-400' : ''}`}>
                        <label className={rowStyle}>
                            <span className="whitespace-nowrap">CPF do titular</span>
                            <input
                                id="sub_cpf"
                                type="text"
                                inputMode="numeric"
                                autoComplete="off"
                                value={cpf}
                                onChange={e => { setCpf(formatCpf(e.target.value)); setCpfError(''); }}
                                placeholder="000.000.000-00"
                                className="flex-1 min-w-0 bg-transparent text-right text-base text-primary-dark placeholder-gray-400 outline-none"
                                aria-invalid={!!cpfError}
                                aria-describedby="sub_cpf_help"
                            />
                        </label>
                    </div>
                    <p id="sub_cpf_help" className={`px-4 mt-1.5 text-xs ${cpfError ? 'text-red-600' : 'text-muted-foreground'}`}>
                        {cpfError || 'Exigido pelo Asaas para emitir a cobrança. Pedimos só uma vez.'}
                    </p>
                </div>
            )}

            {changingMethod && (
                <button type="button" onClick={() => setChangingMethod(false)} className="w-full text-sm text-muted-foreground py-1">
                    Voltar sem trocar
                </button>
            )}
        </>
    );

    const renderAsaasStatus = () => (
        <>
            {!isPro && (
                // Criada, mas a primeira cobrança ainda não foi paga (ou venceu).
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs text-center">
                    <strong>Aguardando pagamento.</strong> Assim que for confirmado, o PRO é liberado.
                    {!openInvoiceUrl && (
                        <p className="mt-2 flex items-center justify-center gap-2">
                            <Loader2 className="w-4 h-4 animate-spin" /> Gerando sua cobrança...
                        </p>
                    )}
                </div>
            )}

            <section>
                <h2 className={titleStyle}>Sua assinatura</h2>
                <div className={groupStyle}>
                    <div className={rowStyle}><span>Plano</span><span>{plan.label} · {plan.price}</span></div>
                    <div className={rowStyle}><span>Pagamento</span><span>{isCard ? 'Cartão' : 'Pix'}</span></div>
                    <div className={rowStyle}>
                        <span>Situação</span>
                        <span className={`font-semibold ${isPro ? 'text-green-700' : 'text-amber-700'}`}>{isPro ? 'Ativa' : 'Aguardando'}</span>
                    </div>
                    {isPro && subscription?.current_period_end && (
                        <div className={rowStyle}><span>Próxima cobrança</span><span>{nextChargeDate(subscription.current_period_end)}</span></div>
                    )}
                </div>
                {isPro && (
                    <p className="px-4 mt-1.5 text-xs text-muted-foreground">
                        {isCard ? 'A cobrança é automática no cartão.' : 'A cobrança é enviada para o seu e-mail.'}
                    </p>
                )}
            </section>

            <div className={groupStyle}>
                {!isPro && (
                    <button type="button" onClick={() => setChangingMethod(true)} className="flex w-full min-h-[48px] items-center justify-center px-4 text-sm text-primary-dark">
                        Trocar forma de pagamento
                    </button>
                )}
                <button
                    type="button"
                    onClick={() => setConfirmCancel(true)}
                    disabled={canceling}
                    className="flex w-full min-h-[48px] items-center justify-center px-4 text-sm text-red-700 disabled:opacity-50"
                >
                    {canceling ? 'Cancelando...' : 'Cancelar assinatura'}
                </button>
            </div>
        </>
    );

    // Ação principal, fixa no rodapé: assinar ou pagar a cobrança em aberto.
    const mainAction = showSubscribeForm
        ? {
            onClick: handleSubscribe,
            icon: method === 'pix' ? QrCode : CreditCard,
            label: `Assinar com ${method === 'pix' ? 'Pix' : 'cartão'}`,
        }
        : !isLegacyPro && openInvoiceUrl
            ? {
                onClick: () => openInvoice(openInvoiceUrl),
                icon: ExternalLink,
                label: !isPro ? 'Pagar agora' : `Pagar cobrança${openDueDate ? ` de ${formatDay(openDueDate)}` : ''}`,
            }
            : null;

    return (
        <div className="min-h-screen bg-background text-foreground font-sans">
            <ConfirmationModal
                isOpen={confirmCancel}
                onClose={() => setConfirmCancel(false)}
                onConfirm={handleCancel}
                title="Cancelar assinatura"
                message={proUntil
                    ? `Nenhuma nova cobrança será feita. Seu PRO continua até ${formatDate(proUntil)}.`
                    : isPro
                        ? 'Nenhuma nova cobrança será feita.'
                        : 'A cobrança pendente será cancelada e você não receberá novas cobranças.'}
                confirmText="Cancelar assinatura"
            />

            <ScreenHeader title="Assinatura" onBack={() => navigate(-1)} />

            <div
                className="mx-auto flex max-w-md flex-col gap-4 px-4 pt-4"
                style={{ paddingBottom: mainAction ? 'calc(7rem + var(--safe-bottom))' : 'calc(2rem + var(--safe-bottom))' }}
            >
                <div className="rounded-xl bg-navy-gradient p-4 text-white">
                    <h2 className="mb-2 text-base font-bold">Jornada360 PRO</h2>
                    <ul className="space-y-1.5">
                        {FEATURES.map(feature => (
                            <li key={feature} className="flex items-start gap-2 text-sm">
                                <Check className="mt-0.5 w-4 h-4 flex-shrink-0 text-accent" />
                                {feature}
                            </li>
                        ))}
                    </ul>
                </div>

                {courtesyUntil && !isPro && (
                    <div className="rounded-xl bg-green-50 p-3 text-center text-xs text-green-800">
                        Você tem PRO de cortesia até <strong>{formatDate(courtesyUntil)}</strong>.
                        <br />Se assinar agora, a cobrança começa hoje.
                    </div>
                )}

                {isLegacyPro ? (
                    <div className="rounded-xl bg-white px-4 py-4 text-center text-sm font-bold text-primary-dark shadow-soft">Você já é PRO ✓</div>
                ) : showSubscribeForm ? renderSubscribeForm() : renderAsaasStatus()}

                <p className="px-4 text-center text-xs text-muted-foreground">
                    Pagamento processado com segurança pelo Asaas. Renova automaticamente; cancele quando quiser.
                </p>
            </div>

            {mainAction && (
                <div
                    className="fixed bottom-0 inset-x-0 z-40 bg-background/95 px-4 pt-3 backdrop-blur"
                    style={{ paddingBottom: 'calc(0.75rem + var(--safe-bottom))' }}
                >
                    <button
                        type="button"
                        onClick={mainAction.onClick}
                        disabled={loading}
                        className="mx-auto flex h-12 w-full max-w-md items-center justify-center gap-2 rounded-xl bg-primary text-sm font-bold text-white transition active:scale-[0.98] disabled:opacity-70"
                    >
                        {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <><mainAction.icon className="w-4 h-4" />{mainAction.label}</>}
                    </button>
                </div>
            )}
        </div>
    );
};

export default SubscriptionPageAsaas;
