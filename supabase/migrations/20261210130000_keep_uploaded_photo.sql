-- Login com Google: cada entrada reescreve avatar_url com a foto do Google. A foto
-- enviada pelo próprio app passa a ficar também em foto_url, que o app prefere.
-- Rodar antes de ligar o botão.
update auth.users
   set raw_user_meta_data = raw_user_meta_data
       || jsonb_build_object('foto_url', raw_user_meta_data->>'avatar_url')
 where raw_user_meta_data->>'avatar_url' like '%/storage/v1/object/public/avatars/%'
   and raw_user_meta_data->>'foto_url' is null;
