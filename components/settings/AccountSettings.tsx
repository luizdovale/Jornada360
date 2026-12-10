import React, { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../hooks/useToast';
import { supabase } from '../../lib/supabaseClient';
import DeleteAccountModal from '../ui/DeleteAccountModal';
import { GoogleLogo } from '../ui/GoogleButton';
import { useProfilePhoto } from '../../hooks/useProfilePhoto';
import { googleLoginAvailable, hasGoogle, startGoogle } from '../../lib/googleAuth';
import { ChevronDown, Eye, EyeOff } from 'lucide-react';

// Aba "Minha conta" da tela de Configurações: nome, senha e exclusão da conta.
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

const AccountSettings: React.FC = () => {
    const { user, updateUserMetadata, isAdmin, adminLoading } = useAuth();
    const { toast } = useToast();

    const [nome, setNome] = useState<string>(user?.user_metadata?.nome || '');
    const [showPasswordFields, setShowPasswordFields] = useState(false);
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [showDeleteAccount, setShowDeleteAccount] = useState(false);

    const { saving: savingPhoto, upload, canUseGooglePhoto, applyGooglePhoto } = useProfilePhoto();

    const connectGoogle = async () => {
        try {
            if (await startGoogle('link') === 'done') {
                toast({ title: 'Google conectado', description: 'Você já pode entrar com ele.' });
            }
        } catch (e) {
            console.error('Erro ao conectar o Google:', e);
            toast({ title: 'Google não conectado', description: 'Tente novamente em instantes.', variant: 'destructive' });
        }
    };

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
        <>
            <form id="profile-form" onSubmit={handleSubmit} className="flex flex-col gap-4">
                <section>
                    <h2 className="px-4 mb-1.5 text-xs font-medium text-muted-foreground">Seus dados</h2>
                    <div className="bg-white rounded-xl shadow-soft divide-y divide-gray-100">
                        <label className={rowStyle}>
                            <span className={labelStyle}>Nome</span>
                            <input type="text" autoComplete="name" placeholder="Seu nome" value={nome} onChange={e => setNome(e.target.value)} className={inputStyle} />
                        </label>
                        {/* A foto é salva na hora: não depende do botão "Salvar". */}
                        <label className={`${rowStyle} cursor-pointer focus-within:ring-2 focus-within:ring-primary/30 rounded-b-xl`}>
                            <span className={labelStyle}>Foto de perfil</span>
                            <span className="text-sm font-semibold text-primary">{savingPhoto ? 'Enviando...' : 'Alterar'}</span>
                            <input type="file" accept="image/*" onChange={upload} disabled={savingPhoto} className="sr-only" />
                        </label>
                        {canUseGooglePhoto && (
                            <button type="button" onClick={applyGooglePhoto} disabled={savingPhoto} className={`${rowStyle} w-full disabled:opacity-50`}>
                                <span className={`${labelStyle} flex items-center gap-3`}><GoogleLogo />Usar foto do Google</span>
                            </button>
                        )}
                    </div>
                    <p className="px-4 mt-1.5 text-xs text-muted-foreground">O e-mail não pode ser alterado.</p>
                </section>

                <section>
                    <h2 className="px-4 mb-1.5 text-xs font-medium text-muted-foreground">Segurança</h2>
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
                </section>

                {googleLoginAvailable && (
                    <section>
                        <h2 className="px-4 mb-1.5 text-xs font-medium text-muted-foreground">Entrar com Google</h2>
                        <div className="bg-white rounded-xl shadow-soft">
                            {hasGoogle(user) ? (
                                <div className={rowStyle}>
                                    <span className={`${labelStyle} flex items-center gap-3`}><GoogleLogo />Google</span>
                                    <span className="text-sm font-medium text-green-700">Conectado ✓</span>
                                </div>
                            ) : (
                                <button type="button" onClick={connectGoogle} className={`${rowStyle} w-full`}>
                                    <span className={`${labelStyle} flex items-center gap-3`}><GoogleLogo />Conectar conta Google</span>
                                </button>
                            )}
                        </div>
                        {!hasGoogle(user) && <p className="px-4 mt-1.5 text-xs text-muted-foreground">Pode ser um Gmail diferente do e-mail desta conta.</p>}
                    </section>
                )}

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
        </>
    );
};

export default AccountSettings;
