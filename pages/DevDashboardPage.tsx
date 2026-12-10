import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import { AdminUserRow } from '../types';
import { Search, Loader2, RefreshCw, ShieldCheck, ChevronDown, Download } from 'lucide-react';
import DevUserDetailModal from '../components/dev/DevUserDetailModal';
import AsaasIntegrationCard from '../components/dev/AsaasIntegrationCard';
import { addDaysToDateString, getLocalDateString } from '../lib/utils';
import { exportUsers, formatDay, hasCourtesy, isPaid } from '../lib/adminUsers';

const NEW_DAYS = 7;      // cadastro recente
const ACTIVE_DAYS = 7;   // lançou jornada há pouco
const IDLE_DAYS = 30;    // parou de lançar

const isPro = (r: AdminUserRow) => isPaid(r) || hasCourtesy(r);
const isPending = (r: AdminUserRow) => r.plan === 'pro' && (r.status === 'pending' || r.status === 'past_due');
const isExpired = (r: AdminUserRow) => r.status === 'expired';
const daysAgo = (days: number) => addDaysToDateString(getLocalDateString(), -days);
const isNew = (r: AdminUserRow) => getLocalDateString(new Date(r.created_at)) > daysAgo(NEW_DAYS);

const FILTERS: { key: string; label: string; test: (r: AdminUserRow) => boolean }[] = [
    { key: 'all', label: 'Todos', test: () => true },
    { key: 'new', label: 'Novos', test: isNew },
    { key: 'pro', label: 'PRO', test: isPro },
    { key: 'courtesy', label: 'Cortesia', test: hasCourtesy },
    { key: 'free', label: 'Grátis', test: r => !isPro(r) },
    { key: 'pending', label: 'Pendentes', test: isPending },
    { key: 'expired', label: 'Vencidos', test: isExpired },
    { key: 'active', label: 'Ativos', test: r => !!r.last_journey_date && r.last_journey_date > daysAgo(ACTIVE_DAYS) },
    { key: 'idle', label: 'Parados', test: r => !!r.last_journey_date && r.last_journey_date <= daysAgo(IDLE_DAYS) },
    { key: 'empty', label: 'Sem jornadas', test: r => !r.journeys_count },
];

const SORTS: { key: string; label: string; compare: (a: AdminUserRow, b: AdminUserRow) => number }[] = [
    { key: 'newest', label: 'Mais novos', compare: (a, b) => b.created_at.localeCompare(a.created_at) },
    { key: 'journeys', label: 'Mais jornadas', compare: (a, b) => b.journeys_count - a.journeys_count },
    { key: 'recent', label: 'Última jornada', compare: (a, b) => (b.last_journey_date || '').localeCompare(a.last_journey_date || '') },
    { key: 'seen', label: 'Último acesso', compare: (a, b) => (b.last_seen_at || '').localeCompare(a.last_seen_at || '') },
    { key: 'email', label: 'E-mail (A-Z)', compare: (a, b) => (a.email || '').localeCompare(b.email || '') },
];

const formatDate = (date: string) => new Date(date + 'T00:00:00').toLocaleDateString('pt-BR');

const Tag: React.FC<{ className: string; children: React.ReactNode }> = ({ className, children }) => (
    <span className={`flex-shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold ${className}`}>{children}</span>
);

const DevDashboardPage: React.FC = () => {
    const [rows, setRows] = useState<AdminUserRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [filter, setFilter] = useState('all');
    const [sort, setSort] = useState('newest');
    const [selectedUser, setSelectedUser] = useState<AdminUserRow | null>(null);

    const loadUsers = async () => {
        setLoading(true);
        const { data, error } = await supabase.rpc('admin_list_users');
        if (!error && data) {
            setRows(data as AdminUserRow[]);
        }
        setLoading(false);
    };

    useEffect(() => {
        loadUsers();
    }, []);

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        const { test } = FILTERS.find(f => f.key === filter)!;
        const { compare } = SORTS.find(o => o.key === sort)!;
        return rows.filter(r => test(r) && (!q || `${r.nome || ''} ${r.email}`.toLowerCase().includes(q))).sort(compare);
    }, [rows, search, filter, sort]);

    const counts = useMemo(
        () => Object.fromEntries(FILTERS.map(f => [f.key, rows.filter(f.test).length])),
        [rows],
    );
    const journeys = useMemo(() => rows.reduce((acc, r) => acc + (r.journeys_count || 0), 0), [rows]);

    const handleExport = async () => {
        try {
            await exportUsers(filtered);
        } catch (e) {
            // Fechar a folha de compartilhamento não é erro.
            console.error('Erro ao exportar usuários:', e);
        }
    };

    return (
        <div className="space-y-4">
            <div className="rounded-2xl bg-navy-gradient p-4 text-white">
                <div className="flex items-center gap-2">
                    <ShieldCheck className="h-5 w-5 text-accent" />
                    <h1 className="text-lg font-bold">Painel DEV</h1>
                </div>
                <div className="mt-3 grid grid-cols-4 gap-1.5 text-center">
                    {[['Usuários', counts.all], [`Novos (${NEW_DAYS} dias)`, counts.new], ['PRO', counts.pro], ['Jornadas', journeys]].map(([label, value]) => (
                        <div key={label} className="rounded-xl bg-white/10 px-1 py-2">
                            <span className="block text-lg font-bold">{Number(value || 0).toLocaleString('pt-BR')}</span>
                            <span className="block text-[10px] text-white/70">{label}</span>
                        </div>
                    ))}
                </div>
            </div>

            <div className="flex gap-2">
                <div className="relative flex-1">
                    <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        placeholder="Buscar por nome ou e-mail..."
                        className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl bg-white text-sm outline-none focus:ring-2 focus:ring-primary/20"
                    />
                </div>
                <button onClick={loadUsers} aria-label="Atualizar lista" className="px-3 rounded-xl border border-gray-200 bg-white text-gray-500 hover:text-primary-dark">
                    <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                </button>
            </div>

            <div role="group" aria-label="Filtrar usuários" className="flex flex-wrap gap-1.5">
                {FILTERS.map(f => (
                    <button
                        key={f.key}
                        type="button"
                        aria-pressed={filter === f.key}
                        onClick={() => setFilter(f.key)}
                        className={`rounded-full border px-3 py-1.5 text-xs ${filter === f.key ? 'border-transparent bg-primary text-white' : 'border-gray-200 bg-white text-gray-600'}`}
                    >
                        {f.label}
                        <span className={`ml-1 font-semibold ${filter === f.key ? 'text-accent' : 'text-gray-400'}`}>{counts[f.key]}</span>
                    </button>
                ))}
            </div>

            <div className="flex items-center justify-between px-1 text-xs text-muted-foreground">
                <span className="flex items-center gap-3">
                    {filtered.length} {filtered.length === 1 ? 'usuário' : 'usuários'}
                    <button type="button" onClick={handleExport} disabled={!filtered.length} className="flex items-center gap-1 font-semibold text-primary-dark disabled:opacity-40">
                        <Download className="h-3.5 w-3.5" /> Exportar
                    </button>
                </span>
                <label className="flex items-center gap-1">
                    Ordenar:
                    <span className="relative">
                        <select value={sort} onChange={e => setSort(e.target.value)} className="appearance-none bg-transparent pr-4 font-semibold text-primary-dark outline-none">
                            {SORTS.map(o => <option key={o.key} value={o.key}>{o.label}</option>)}
                        </select>
                        <ChevronDown className="pointer-events-none absolute right-0 top-1/2 h-3 w-3 -translate-y-1/2" />
                    </span>
                </label>
            </div>

            <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
                {loading ? (
                    <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
                ) : filtered.length === 0 ? (
                    <p className="p-6 text-sm text-gray-400 text-center">Nenhum usuário encontrado.</p>
                ) : (
                    <div className="divide-y divide-gray-100">
                        {filtered.map(r => (
                            <button
                                key={r.id}
                                onClick={() => setSelectedUser(r)}
                                className="w-full flex items-center gap-3 px-3 py-3 text-left hover:bg-gray-50 transition-colors"
                            >
                                <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary-light text-sm font-bold uppercase text-primary-dark">
                                    {r.avatar_url ? <img src={r.avatar_url} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" /> : r.email?.[0]}
                                </span>
                                <span className="min-w-0 flex-1">
                                    <span className="block truncate text-sm font-semibold text-primary-dark">{r.nome || r.email}</span>
                                    {r.nome && <span className="block truncate text-xs text-gray-500">{r.email}</span>}
                                    <span className="block text-xs text-gray-400">
                                        {r.journeys_count} {r.journeys_count === 1 ? 'jornada' : 'jornadas'} · desde {new Date(r.created_at).toLocaleDateString('pt-BR')}
                                        {r.last_journey_date ? ` · última em ${formatDate(r.last_journey_date)}` : ''}
                                        {r.last_seen_at ? ` · acesso em ${formatDay(r.last_seen_at)}` : ''}
                                    </span>
                                </span>
                                {r.role === 'admin' && <Tag className="bg-accent/15 text-accent">ADMIN</Tag>}
                                {isNew(r) && <Tag className="bg-amber-100 text-amber-800">NOVO</Tag>}
                                {isPaid(r) && <Tag className="bg-primary-light text-primary-dark">PRO</Tag>}
                                {!isPaid(r) && hasCourtesy(r) && <Tag className="bg-green-100 text-green-800">CORTESIA</Tag>}
                                {isPending(r) && <Tag className="bg-rose-100 text-rose-800">PENDENTE</Tag>}
                                {isExpired(r) && <Tag className="bg-gray-100 text-gray-600">VENCIDO</Tag>}
                            </button>
                        ))}
                    </div>
                )}
            </div>

            <AsaasIntegrationCard />

            {selectedUser && (
                <DevUserDetailModal
                    userRow={selectedUser}
                    onClose={() => setSelectedUser(null)}
                    onChanged={loadUsers}
                />
            )}
        </div>
    );
};

export default DevDashboardPage;
