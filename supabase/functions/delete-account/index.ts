// Exclusão de conta (a própria ou, pelo Painel DEV, a de outro usuário): cancela as cobranças recorrentes e só então apaga o usuário.
// Se algum cancelamento falhar, nada é apagado (senão a cobrança continuaria sem dono).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient, type SupabaseClient } from "jsr:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const MP_ACCESS_TOKEN = Deno.env.get("MP_ACCESS_TOKEN") ?? "";
const ASAAS_API_KEY = Deno.env.get("ASAAS_API_KEY") ?? "";
// Mesma regra do asaas-subscription.
const ASAAS_BASE_URL = Deno.env.get("ASAAS_BASE_URL") ??
  (ASAAS_API_KEY.startsWith("$aact_hmlg_") ? "https://api-sandbox.asaas.com/v3" : "https://api.asaas.com/v3");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function asaas(path: string, method = "GET"): Promise<{ ok: boolean; status: number; data: any }> {
  const res = await fetch(`${ASAAS_BASE_URL}${path}`, {
    method,
    headers: { access_token: ASAAS_API_KEY, "User-Agent": "Jornada360" },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) console.error("Asaas error", method, path, res.status, JSON.stringify(data));
  return { ok: res.ok, status: res.status, data };
}

// Remove todas as assinaturas do cliente no Asaas, não só a registrada no banco.
async function cancelAsaas(customerId: string | null, subscriptionId: string | null): Promise<boolean> {
  if (!customerId && !subscriptionId) return true;
  if (!ASAAS_API_KEY) return false;

  const ids = new Set<string>();
  if (subscriptionId) ids.add(subscriptionId);
  if (customerId) {
    const list = await asaas(`/subscriptions?customer=${encodeURIComponent(customerId)}&limit=100`);
    if (!list.ok) return false;
    for (const s of list.data.data ?? []) if (!s.deleted) ids.add(s.id);
  }

  for (const id of ids) {
    const res = await asaas(`/subscriptions/${id}`, "DELETE");
    if (res.ok || res.status === 404) continue;
    // Já removida antes também conta como cancelada.
    const check = await asaas(`/subscriptions/${id}`);
    if (!(check.ok && check.data.deleted)) return false;
  }
  return true;
}

async function cancelMercadoPago(preapprovalId: string | null): Promise<boolean> {
  if (!preapprovalId) return true;
  if (!MP_ACCESS_TOKEN) return false;

  const url = `https://api.mercadopago.com/preapproval/${encodeURIComponent(preapprovalId)}`;
  const headers = { Authorization: `Bearer ${MP_ACCESS_TOKEN}`, "Content-Type": "application/json" };
  const current = await fetch(url, { headers });
  if (current.status === 404) return true;
  if (!current.ok) {
    console.error("Mercado Pago fetch error", current.status, await current.text());
    return false;
  }
  if ((await current.json()).status === "cancelled") return true;

  const res = await fetch(url, { method: "PUT", headers, body: JSON.stringify({ status: "cancelled" }) });
  if (!res.ok) console.error("Mercado Pago cancel error", res.status, await res.text());
  return res.ok;
}

// As fotos são salvas como "<user_id>-<aleatório>.<ext>". Falha aqui não desfaz a exclusão.
async function removeAvatars(admin: SupabaseClient, userId: string) {
  const { data, error } = await admin.storage.from("avatars").list("", { search: userId, limit: 1000 });
  if (error) return console.error("Avatar list error:", error);
  const files = (data ?? []).map((f) => f.name).filter((name) => name.startsWith(`${userId}-`));
  if (!files.length) return;
  const { error: removeError } = await admin.storage.from("avatars").remove(files);
  if (removeError) console.error("Avatar remove error:", removeError);
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405);

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Missing authorization" }, 401);

    const authedClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userError } = await authedClient.auth.getUser();
    if (userError || !userData?.user) return json({ error: "Not authenticated" }, 401);
    const callerId = userData.user.id;

    const body = await req.json().catch(() => ({}));
    if (body.confirm !== "EXCLUIR") return json({ error: "Confirmação inválida." }, 400);

    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const roleOf = async (id: string) => {
      const { data, error } = await admin.from("profiles").select("role").eq("id", id).maybeSingle();
      if (error) throw error;
      return data?.role;
    };

    // Sem target_id, apaga a conta de quem está logado. Com target_id, só um administrador.
    let userId = callerId;
    if (body.target_id !== undefined) {
      if ((await roleOf(callerId)) !== "admin") return json({ error: "Acesso restrito." }, 403);
      if (typeof body.target_id !== "string" || !body.target_id || body.target_id === callerId) {
        return json({ error: "Usuário inválido." }, 400);
      }
      userId = body.target_id;
    }

    if ((await roleOf(userId)) === "admin") {
      return json({ error: "A conta de administrador não pode ser excluída pelo app." }, 403);
    }

    const { data: sub, error: subError } = await admin
      .from("subscriptions")
      .select("status, current_period_end, canceled_at, asaas_customer_id, asaas_subscription_id, mp_preapproval_id")
      .eq("user_id", userId)
      .maybeSingle();
    if (subError) throw subError;

    if (sub) {
      const canceled =
        (await cancelAsaas(sub.asaas_customer_id, sub.asaas_subscription_id)) &&
        (await cancelMercadoPago(sub.mp_preapproval_id));
      if (!canceled) {
        return json({ error: "Não foi possível cancelar a assinatura, então a conta não foi excluída. Tente novamente." }, 502);
      }
      // Se a exclusão falhar logo abaixo, o app já mostra a assinatura como cancelada.
      if ((sub.asaas_subscription_id || sub.mp_preapproval_id) && !sub.canceled_at) {
        const paid = !!sub.current_period_end && new Date(sub.current_period_end) > new Date();
        await admin
          .from("subscriptions")
          .update({
            canceled_at: new Date().toISOString(),
            status: paid ? sub.status : "canceled",
            updated_at: new Date().toISOString(),
          })
          .eq("user_id", userId);
      }
    }

    const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
    if (deleteError) {
      console.error("deleteUser error:", deleteError);
      return json({ error: "Não foi possível excluir a conta. Fale com o suporte." }, 500);
    }

    await removeAvatars(admin, userId);
    return json({ deleted: true });
  } catch (err) {
    console.error("Unexpected error:", err);
    return json({ error: "Erro inesperado" }, 500);
  }
});
