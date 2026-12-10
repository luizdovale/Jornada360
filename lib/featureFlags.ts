// Cobrança pelo Asaas. Enquanto false, só administradores veem a nova tela de
// assinatura (para testar no sandbox); os demais continuam no Mercado Pago.
export const ASAAS_CHECKOUT_FOR_EVERYONE = true;

// "Entrar com Google" (site e iPhone). Ligar só depois que a credencial do Google
// estiver cadastrada no Supabase: sem ela o botão leva a uma tela de erro.
export const GOOGLE_LOGIN = true;

// Aviso "atualize o app" no Android antigo. Ligar só depois que a versão 3.1.0 estiver
// disponível em produção na Play Store: antes disso não há o que atualizar.
export const APP_UPDATE_NOTICE = false;
