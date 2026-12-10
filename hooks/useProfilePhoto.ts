import { ChangeEvent, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabaseClient';
import { useToast } from './useToast';
import { googlePhotoOf } from '../lib/googleAuth';

// Troca da foto de perfil, usada no topo da tela inicial e em "Minha conta".
export const useProfilePhoto = () => {
    const { user, updateUserMetadata } = useAuth();
    const { toast } = useToast();
    const [saving, setSaving] = useState(false);

    const save = async (change: () => Promise<void>, success: string) => {
        setSaving(true);
        try {
            await change();
            toast({ title: 'Sucesso', description: success });
        } catch (error) {
            console.error('Erro ao atualizar a foto:', error);
            toast({ title: 'Erro', description: 'Falha ao atualizar foto.', variant: 'destructive' });
        } finally {
            setSaving(false);
        }
    };

    const upload = async (event: ChangeEvent<HTMLInputElement>) => {
        const input = event.target;
        const file = input.files?.[0];
        // Limpa o campo para a mesma imagem poder ser escolhida de novo.
        input.value = '';
        if (!file || !user || !file.type.startsWith('image/')) return;
        await save(async () => {
            const fileName = `${user.id}-${Math.random()}.${file.name.split('.').pop()}`;
            const { error } = await supabase.storage.from('avatars').upload(fileName, file, { upsert: true });
            if (error) throw error;
            const { data: { publicUrl } } = supabase.storage.from('avatars').getPublicUrl(fileName);
            await updateUserMetadata({ avatar_url: publicUrl, foto_url: publicUrl });
        }, 'Foto atualizada.');
    };

    const googlePhoto = googlePhotoOf(user);
    // Só faz sentido quando há uma foto enviada pelo app no lugar da do Google.
    const canUseGooglePhoto = !!googlePhoto && !!user?.user_metadata?.foto_url;

    const applyGooglePhoto = () => save(
        () => updateUserMetadata({ avatar_url: googlePhoto, foto_url: null }),
        'Agora usamos a foto da sua conta Google.',
    );

    return { saving, upload, canUseGooglePhoto, applyGooglePhoto };
};
