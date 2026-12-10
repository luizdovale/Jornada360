import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { AdminUserRow } from '../types';
import { getLocalDateString } from './utils';

// "PRO" pago só conta com pagamento confirmado (status active). plan='pro' sozinho
// só significa que o checkout foi iniciado.
export const isPaid = (r: AdminUserRow) => r.plan === 'pro' && r.status === 'active';
export const hasCourtesy = (r: { courtesy_until?: string | null }) =>
    !!r.courtesy_until && new Date(r.courtesy_until).getTime() > Date.now();

export const formatDay = (iso: string) => new Date(iso).toLocaleDateString('pt-BR');

// Último dia do período pago (o do Asaas termina à meia-noite seguinte).
export const paidUntil = (r: AdminUserRow) =>
    r.current_period_end ? formatDay(new Date(new Date(r.current_period_end).getTime() - 1).toISOString()) : '';

export const paymentLabel = (r: AdminUserRow) => {
    if (!isPaid(r) && r.status !== 'pending' && r.status !== 'expired') return '';
    const via = r.provider === 'asaas' ? 'Asaas' : r.payment_method ? 'Mercado Pago' : 'Manual';
    const method = r.payment_method === 'pix' ? 'Pix' : r.payment_method === 'card' ? 'cartão' : '';
    const cycle = r.billing_interval === 'yearly' ? 'anual' : r.billing_interval === 'monthly' ? 'mensal' : '';
    return [via, method, cycle].filter(Boolean).join(' · ');
};

// O nome é digitado pelo usuário: sem o apóstrofo, um nome começando com "="
// viraria fórmula na planilha.
const cell = (value: string | number) => {
    const text = String(value);
    return `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;
};

export const exportUsers = async (rows: AdminUserRow[]) => {
    const header = ['Nome', 'E-mail', 'Cadastro', 'Último acesso', 'Jornadas', 'Última jornada', 'Situação', 'Pagamento', 'Pago até', 'Cortesia até'];
    const lines = rows.map(r => [
        r.nome || '',
        r.email,
        formatDay(r.created_at),
        r.last_seen_at ? formatDay(r.last_seen_at) : '',
        r.journeys_count,
        r.last_journey_date ? formatDay(r.last_journey_date + 'T00:00:00') : '',
        isPaid(r) ? 'PRO' : hasCourtesy(r) ? 'Cortesia' : r.status === 'expired' ? 'Vencido' : r.status === 'pending' ? 'Pendente' : 'Grátis',
        paymentLabel(r),
        isPaid(r) || r.status === 'expired' ? paidUntil(r) : '',
        hasCourtesy(r) ? formatDay(r.courtesy_until!) : '',
    ]);
    // BOM e ";" para o Excel em português abrir com os acentos e as colunas certas.
    const csv = '\uFEFF' + [header, ...lines].map(line => line.map(cell).join(';')).join('\r\n');
    const name = `usuarios-jornada360-${getLocalDateString()}.csv`;

    if (Capacitor.isNativePlatform()) {
        const file = await Filesystem.writeFile({ path: name, data: csv, directory: Directory.Cache, encoding: Encoding.UTF8 });
        await Share.share({ title: name, url: file.uri, dialogTitle: 'Exportar usuários' });
        return;
    }
    const file = new File([csv], name, { type: 'text/csv' });
    if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
        return;
    }
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
};
