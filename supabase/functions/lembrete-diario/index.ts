// @ts-nocheck — este arquivo roda no Deno (Supabase), não no site; sem isto o VS Code
// mostra erros falsos em Problems ("Cannot find name 'Deno'").
// Supabase Edge Function "lembrete-diario" — envia o lembrete do diário (Web Push).
//
// Quem chama:
//   * O agendamento do banco (012_agendar_lembrete.sql), às 7h e às 12h, com o
//     cabeçalho x-lembrete-segredo. Envia só para atletas que ativaram o lembrete
//     e ainda não preencheram o diário de hoje (horário de Brasília).
//   * O botão "Enviar um teste" do Perfil, com o login do atleta: envia um teste
//     só para os aparelhos dele.
//
// Segredos (Supabase > Edge Functions > Secrets): VAPID_PUBLIC_KEY e VAPID_PRIVATE_KEY.
// SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY o Supabase já fornece sozinho.
// Publicar com "Verify JWT" DESLIGADO (o agendamento não tem login; a função confere sozinha).
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

webpush.setVapidDetails(
  'mailto:equipeswimperformance@gmail.com',
  Deno.env.get('VAPID_PUBLIC_KEY') ?? '',
  Deno.env.get('VAPID_PRIVATE_KEY') ?? '',
);

const admin = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '');

const MESSAGES = {
  manha: { title: 'Diário de hoje', body: 'Bom dia! Leva um minuto: preencha o seu diário antes do treino.' },
  tarde: { title: 'Diário de hoje', body: 'Ainda falta o seu diário de hoje. Preencha agora para o técnico acompanhar.' },
  teste: { title: 'Swim Performance', body: 'Teste: as notificações estão funcionando neste aparelho.' },
};

type Sub = { endpoint: string; p256dh: string; auth: string };

async function sendAll(subs: Sub[], message: { title: string; body: string }) {
  const payload = JSON.stringify({ ...message, url: './' });
  let enviados = 0, removidos = 0, falhas = 0;
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          payload,
          { TTL: 4 * 60 * 60 }, // se o celular estiver desligado, tenta entregar por até 4 h
        );
        enviados++;
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) {
          // A pessoa desinstalou o app ou bloqueou: a inscrição não vale mais
          await admin.from('push_subscriptions').delete().eq('endpoint', s.endpoint);
          removidos++;
        } else {
          falhas++;
          console.error('Falha ao enviar', status, (err as Error).message);
        }
      }
    }),
  );
  return { enviados, removidos, falhas };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply({ erro: 'Use POST' }, 405);

  const body = await req.json().catch(() => ({}));

  // 1) Teste pedido pelo próprio atleta (logado)
  if (body.teste === true) {
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    const { data: auth } = await admin.auth.getUser(token);
    if (!auth?.user) return reply({ erro: 'Entre na sua conta para testar' }, 401);
    const { data: subs, error } = await admin
      .from('push_subscriptions')
      .select('endpoint, p256dh, auth')
      .eq('user_id', auth.user.id);
    if (error) return reply({ erro: error.message }, 500);
    return reply(await sendAll(subs ?? [], MESSAGES.teste));
  }

  // 2) Lembrete agendado (o banco confere o segredo)
  const { data: subs, error } = await admin.rpc('diary_reminder_targets', {
    p_segredo: req.headers.get('x-lembrete-segredo') ?? '',
  });
  if (error) return reply({ erro: 'Não autorizado' }, 401);
  const message = body.turno === 'tarde' ? MESSAGES.tarde : MESSAGES.manha;
  const result = await sendAll((subs ?? []) as Sub[], message);
  console.log('Lembrete', body.turno ?? 'manha', result);
  return reply(result);
});
