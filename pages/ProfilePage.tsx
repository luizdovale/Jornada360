import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../hooks/useToast';
import { supabase } from '../lib/supabaseClient';
import ScreenHeader from '../components/layout/ScreenHeader';
import DeleteAccountModal from '../components/ui/DeleteAccountModal';
import { ChevronDown, Eye, EyeOff } from 'lucide-react';

// Linha de uma lista agrupada, no mesmo padrão das telas de jornada e configurações.
const rowStyle = 'flex items-center justify-between gap-3 min-h-[48px] px-4';
const labelStyle = 'text-sm text-primary-dark whitespace-nowrap';
const inputStyle = 'flex-1 min-w-0 bg-transparent text-right text-base text-primary-dark placeholder-gray-400 outline-none';

const PasswordRow: React.FC<{ id: string; label: string; placeholder: string; value: string; onChange: (value: string) => void }> = ({ id, label, placeholder, value, onChange }) => {
    const [visible, setVisible] = useState(false);
    return (
        <div className={rowStyle}>
            <label htmlFor={id} className={labelStyle}>{label}</label>
            <input
                id={id}
                type={visible ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder={placeholder}
                value={value}
                onChange={e => onChange(e.target.value)}
                className={inputStyle}
            />
            <button
                type="button"
                onClick={() => setVisible(v => !v)}
                aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'}
                className="-mr-2 p-2 flex-shrink-0 text-gray-400"
            >
                {visible ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
        </div>
    );
};

const ProfilePage: React.FC = () => {
    const { user, updateUserMetadata, isAdmin, adminLoading } = useAuth();
    const { toast } = useToast();
    const navigate = useNavigate();

    const [nome, setNome] = useState<string>(user?.user_metadata?.nome || '');
    const [showPasswordFields, setShowPasswordFields] = useState(false);
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [showDeleteAccount, setShowDeleteAccount] = useState(false);

    const initials = nome.trim().split(/\s+/).filter(Boolean)
        .filter((_, i, words) => i === 0 || i === words.length - 1)
        .map(word => word[0].toUpperCase())
        .join('') || (user?.email?.[0] || '?').toUpperCase();

    const togglePasswordFields = () => {
        // Ao recolher, descarta o que foi digitado: nada escondido é salvo.
        if (showPasswordFields) {
            setPassword('');
            setConfirmPassword('');
        }
        setShowPasswordFields(!showPasswordFields);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const nameChanged = nome.trim() !== (user?.user_metadata?.nome || '').trim();
        const passwordChanged = password !== '' || confirmPassword !== '';

        if (!nameChanged && !passwordChanged) {
            toast({ title: 'Nada para salvar', description: 'Você não alterou o nome nem a senha.' });
            return;
        }
        // Confere tudo antes de salvar qualquer coisa.
        if (nameChanged && nome.trim().length < 2) {
            toast({ title: 'Nome inválido', description: 'O nome deve ter pelo menos 2 caracteres.', variant: 'destructive' });
            return;
        }
        if (passwordChanged && password.length < 6) {
            toast({ title: 'Senha muito curta', description: 'A senha deve ter no mínimo 6 caracteres.', variant: 'destructive' });
            return;
        }
        if (passwordChanged && password !== confirmPassword) {
            toast({ title: 'Senhas não conferem', description: 'As senhas digitadas não são iguais.', variant: 'destructive' });
            return;
        }

        setLoading(true);
        if (nameChanged) {
            try {
                await updateUserMetadata({ nome: nome.trim() });
            } catch (error: any) {
                toast({ title: 'Erro ao atualizar nome', description: error.message, variant: 'destructive' });
                setLoading(false);
                return;
            }
        }
        if (passwordChanged) {
            const { error } = await supabase.auth.updateUser({ password });
            if (error) {
                toast({
                    title: 'Erro ao atualizar senha',
                    description: nameChanged ? `O nome foi salvo, mas a senha não: ${error.message}` : error.message,
                    variant: 'destructive',
                });
                setLoading(false);
                return;
            }
            setPassword('');
            setConfirmPassword('');
            setShowPasswordFields(false);
        }
        setLoading(false);
        toast({
            title: 'Sucesso!',
            description: nameChanged && passwordChanged ? 'Nome e senha atualizados.' : nameChanged ? 'Seu nome foi atualizado.' : 'Sua senha foi alterada.',
        });
    };

    return (
        <div className="min-h-screen bg-background text-foreground font-sans">
            <ScreenHeader title="Meu Perfil" onBack={() => navigate('/')} />

            <form id="profile-form" onSubmit={handleSubmit} className="mx-auto flex max-w-md flex-col gap-4 px-4 pt-5 pb-28 md:max-w-2xl">
                <div aria-hidden="true" className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary text-xl font-semibold text-white">
                    {initials}
                </div>

                <section>
                    <h2 className="px-4 mb-1.5 text-xs font-medium text-muted-foreground">Seus dados</h2>
                    <div className="bg-white rounded-xl shadow-soft divide-y divide-gray-100">
                        <label className={rowStyle}>
                            <span className={labelStyle}>Nome</span>
                            <input type="text" autoComplete="name" placeholder="Seu nome" value={nome} onChange={e => setNome(e.target.value)} className={inputStyle} />
                        </label>
                        <div className={rowStyle}>
                            <span className={labelStyle}>E-mail</span>
                            <span className="min-w-0 truncate text-sm text-gray-400">{user?.email}</span>
                        </div>
                    </div>
                    <p className="px-4 mt-1.5 text-xs text-muted-foreground">O e-mail não pode ser alterado.</p>
                </section>

                <div className="bg-white rounded-xl shadow-soft divide-y divide-gray-100">
                    <button type="button" onClick={togglePasswordFields} aria-expanded={showPasswordFields} className={`${rowStyle} w-full`}>
                        <span className={labelStyle}>Alterar senha</span>
                        <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${showPasswordFields ? 'rotate-180' : ''}`} />
                    </button>
                    {showPasswordFields && (
                        <>
                            <PasswordRow id="password" label="Nova" placeholder="Mínimo 6 caracteres" value={password} onChange={setPassword} />
                            <PasswordRow id="confirmPassword" label="Confirmar" placeholder="Repita a senha" value={confirmPassword} onChange={setConfirmPassword} />
                        </>
                    )}
                </div>

                {/* A conta de administrador não é excluída pelo app. */}
                {!adminLoading && !isAdmin && (
                    <button type="button" onClick={() => setShowDeleteAccount(true)} className="self-center px-4 py-2 text-xs text-muted-foreground underline">
                        Excluir minha conta
                    </button>
                )}
            </form>

            {showDeleteAccount && <DeleteAccountModal onClose={() => setShowDeleteAccount(false)} />}

            <div
                className="fixed bottom-0 inset-x-0 z-40 bg-background/95 px-4 pt-3 backdrop-blur"
                style={{ paddingBottom: 'calc(0.75rem + var(--safe-bottom))' }}
            >
                <button type="submit" form="profile-form" disabled={loading} className="mx-auto block h-12 w-full max-w-md rounded-xl bg-primary text-sm font-bold text-white transition active:scale-[0.98] disabled:opacity-70 md:max-w-2xl">
                    {loading ? 'Salvando...' : 'Salvar'}
                </button>
            </div>
        </div>
    );
};

export default ProfilePage;
