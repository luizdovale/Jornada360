import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../hooks/useToast';
import { supabase } from '../../lib/supabaseClient';

const CONFIRM_WORD = 'EXCLUIR';

/** Confirmação da exclusão definitiva da própria conta. */
const DeleteAccountModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
    const { user, isPro } = useAuth();
    const { toast } = useToast();
    const navigate = useNavigate();
    const [typed, setTyped] = useState('');
    const [deleting, setDeleting] = useState(false);

    const confirmed = typed.trim().toUpperCase() === CONFIRM_WORD;

    const handleDelete = async () => {
        if (!confirmed || deleting) return;
        setDeleting(true);
        try {
            const { data, error } = await supabase.functions.invoke('delete-account', { body: { confirm: CONFIRM_WORD } });
            if (error || !data?.deleted) {
                const body = await error?.context?.json?.().catch(() => null);
                throw new Error(body?.error || 'Não foi possível excluir a conta. Tente novamente.');
            }
        } catch (e: any) {
            toast({ title: 'Conta não excluída', description: e.message, variant: 'destructive' });
            setDeleting(false);
            return;
        }

        // Apaga o que ficou guardado neste aparelho (cache e rascunhos).
        Object.keys(localStorage)
            .filter(key => (user && key.includes(user.id)) || key.startsWith('jornada360_journey_draft'))
            .forEach(key => localStorage.removeItem(key));
        toast({ title: 'Conta excluída', description: 'Seus dados foram apagados.' });
        // scope local: a sessão já não existe no servidor.
        await supabase.auth.signOut({ scope: 'local' });
        navigate('/login', { replace: true });
    };

    return (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60">
            <div className="keyboard-space flex min-h-full items-center justify-center p-4">
                <div role="dialog" aria-modal="true" aria-labelledby="delete-account-title" className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-lg">
                    <h2 id="delete-account-title" className="text-lg font-bold text-primary-dark">Excluir minha conta</h2>
                    <p className="mt-2 text-sm text-muted-foreground">
                        Serão apagados para sempre suas jornadas, configurações, foto e dados de acesso. Não dá para desfazer.
                    </p>
                    {isPro && (
                        <p className="mt-2 text-sm font-medium text-primary-dark">
                            Sua assinatura PRO será encerrada. Dias já pagos são perdidos, sem reembolso automático.
                        </p>
                    )}
                    <button type="button" onClick={() => navigate('/reports')} disabled={deleting} className="mt-3 text-sm font-semibold text-primary underline">
                        Gerar um PDF antes
                    </button>

                    <label htmlFor="delete_confirm" className="mt-4 block text-sm text-primary-dark">
                        Digite <strong>{CONFIRM_WORD}</strong> para confirmar
                    </label>
                    <input
                        id="delete_confirm"
                        type="text"
                        autoComplete="off"
                        autoCapitalize="characters"
                        value={typed}
                        onChange={e => setTyped(e.target.value)}
                        disabled={deleting}
                        className="mt-1.5 h-11 w-full rounded-lg bg-primary-light px-3 text-base text-primary-dark outline-none focus:ring-2 focus:ring-primary/30"
                    />

                    <div className="mt-5 flex gap-3">
                        <button type="button" onClick={onClose} disabled={deleting} className="h-11 flex-1 rounded-xl bg-gray-200 text-sm font-semibold text-gray-800 disabled:opacity-60">
                            Cancelar
                        </button>
                        <button type="button" onClick={handleDelete} disabled={!confirmed || deleting} className="h-11 flex-1 rounded-xl bg-red-600 text-sm font-semibold text-white disabled:opacity-40">
                            {deleting ? 'Excluindo...' : 'Excluir conta'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default DeleteAccountModal;
