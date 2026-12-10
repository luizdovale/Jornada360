import { Capacitor } from '@capacitor/core';
import type { User } from '@supabase/supabase-js';
import { supabase } from './supabaseClient';
import { GOOGLE_LOGIN } from './featureFlags';

// O Google não permite este login dentro do WebView, que é como o app Android roda.
export const googleLoginAvailable = GOOGLE_LOGIN && !Capacitor.isNativePlatform();

type Mode = 'login' | 'link';
const KEY = 'google-auth';
const MAX_AGE = 10 * 60 * 1000;

// O Google devolve a pessoa para a raiz do site; a anotação diz, na volta, se ela
// estava entrando ou ligando o Google à conta em que já está.
export const startGoogle = async (mode: Mode) => {
    localStorage.setItem(KEY, JSON.stringify({ mode, at: Date.now() }));
    const credentials = {
        provider: 'google' as const,
        options: { redirectTo: window.location.origin, queryParams: { prompt: 'select_account' } },
    };
    const { error } = mode === 'link'
        ? await supabase.auth.linkIdentity(credentials)
        : await supabase.auth.signInWithOAuth(credentials);
    if (error) {
        localStorage.removeItem(KEY);
        throw error;
    }
};

export const takeGoogleMode = (): Mode | null => {
    const saved = localStorage.getItem(KEY);
    if (!saved) return null;
    localStorage.removeItem(KEY);
    try {
        const { mode, at } = JSON.parse(saved);
        return Date.now() - at < MAX_AGE ? mode : null;
    } catch {
        return null;
    }
};

export const hasGoogle = (user: User | null) => !!user?.identities?.some(i => i.provider === 'google');

// O Google manda o nome em full_name; o app usa "nome".
export const fillNameFromGoogle = async (user: User) => {
    const name = user.user_metadata?.full_name || user.user_metadata?.name;
    if (user.user_metadata?.nome || !name) return;
    const { error } = await supabase.auth.updateUser({ data: { nome: name } });
    if (error) console.error('Erro ao salvar o nome vindo do Google:', error);
};

// A foto enviada pelo app vale mais (cada entrada pelo Google reescreve avatar_url).
// Sem ela, usa a da conta Google: quem só ligou o Google à conta não a tem em
// avatar_url, apenas nos dados da identidade.
export const googlePhotoOf = (user: User | null): string | undefined => {
    const google = user?.identities?.find(i => i.provider === 'google')?.identity_data;
    return google?.avatar_url || google?.picture;
};

export const photoOf = (user: User | null): string | undefined =>
    user?.user_metadata?.foto_url || user?.user_metadata?.avatar_url || googlePhotoOf(user);
