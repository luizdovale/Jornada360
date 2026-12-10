import React from 'react';
import { X } from 'lucide-react';

// Aviso da Estimativa de ganhos, só para contas que já existiam quando ela foi lançada.
// "Ver mais tarde" só fecha: o aviso volta na próxima abertura, até a pessoa ver a tela.
const ACCOUNTS_CREATED_BEFORE = new Date('2026-12-10T00:00:00-03:00').getTime();
const storageKey = (userId: string) => `earnings-news-seen:${userId}`;

/** Vai na conta (vale em qualquer aparelho); a cópia local cobre uma falha de conexão ao salvar. */
export const shouldShowEarningsNews = (user: any): boolean =>
    !!user?.created_at
    && new Date(user.created_at).getTime() < ACCOUNTS_CREATED_BEFORE
    && !user.user_metadata?.earnings_news_seen
    && !localStorage.getItem(storageKey(user.id));

export const rememberEarningsNews = (userId: string) => localStorage.setItem(storageKey(userId), '1');

const EarningsNewsSheet: React.FC<{ onOpen: () => void; onClose: () => void }> = ({ onOpen, onClose }) => (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/60 sm:items-center sm:p-4" onClick={onClose}>
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="earnings-news-title"
            className="max-h-full w-full max-w-md overflow-y-auto rounded-t-[28px] bg-white shadow-floating sm:rounded-[28px]"
            onClick={e => e.stopPropagation()}
        >
            <div className="relative bg-navy-gradient px-6 py-6 text-center">
                <button type="button" onClick={onClose} aria-label="Fechar" className="absolute right-4 top-3.5 flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-white">
                    <X className="h-4 w-4" />
                </button>
                <p className="mb-3.5 text-[11px] font-semibold uppercase tracking-widest text-accent">Novidade</p>
                <div className="rounded-2xl bg-white px-4 py-3.5 text-left">
                    <div className="flex items-center justify-between">
                        <span className="text-xs text-muted-foreground">Líquido estimado do mês</span>
                        <span className="rounded-md bg-primary-light px-2 py-0.5 text-[10px] text-primary-dark">exemplo</span>
                    </div>
                    <p className="mb-2.5 mt-0.5 text-3xl font-bold tracking-tight text-primary-dark">R$ 3.010,61</p>
                    <div className="flex justify-between border-t border-gray-100 pt-2 text-xs text-muted-foreground">
                        <span>Ganhos <b className="font-semibold text-primary-dark">R$ 3.294,54</b></span>
                        <span>Descontos <b className="font-semibold text-primary-dark">R$ 283,93</b></span>
                    </div>
                </div>
            </div>

            <div className="px-6 pt-5 text-center" style={{ paddingBottom: 'calc(1.25rem + var(--safe-bottom))' }}>
                <h2 id="earnings-news-title" className="text-xl font-bold text-primary-dark">Quanto você vai receber?</h2>
                <p className="mt-1.5 mb-5 text-sm text-muted-foreground">A Estimativa de ganhos calcula pelas jornadas que você já lança.</p>
                <button type="button" onClick={onOpen} className="h-12 w-full rounded-xl bg-primary text-sm font-bold text-white active:scale-[0.98]">
                    Ver minha estimativa
                </button>
                <button type="button" onClick={onClose} className="mt-1 w-full py-3 text-[13px] font-semibold text-muted-foreground">
                    Ver mais tarde
                </button>
            </div>
        </div>
    </div>
);

export default EarningsNewsSheet;
