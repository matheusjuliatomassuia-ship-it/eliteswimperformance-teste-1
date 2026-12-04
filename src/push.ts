// Lembrete do diário por notificação (Web Push).
// O atleta ativa no Perfil; o celular cria uma "inscrição" (endereço de entrega
// do navegador) e o site guarda essa inscrição no Supabase. Às 7h e às 12h a
// função lembrete-diario do Supabase envia o aviso para quem não preencheu.
import { supabase } from './supabaseSync';
import { isInstalled, isIos } from './pwa';

// Chave PÚBLICA do Web Push (pode ficar no código; a privada fica só no Supabase).
export const VAPID_PUBLIC_KEY =
  'BIfyJr9SjgdEWe8CC-gkg7trOA3xinO4bqq3jREYNu4UOq0rfRwd5l-wg4qWkDIbmW0pe_hxhHVOfGRXMgrtp9E';

export const REMINDER_HOURS = '7h e 12h';

export type PushState =
  | 'needs-install' // iPhone fora do app instalado
  | 'unsupported'   // navegador sem notificação
  | 'dev'           // npm run dev (o service worker só roda no site publicado)
  | 'denied'        // a pessoa bloqueou as notificações do site
  | 'off'
  | 'on';

const supported = () =>
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && VAPID_PUBLIC_KEY !== '';

// A chave vem em base64 "de URL"; o navegador quer os bytes.
function keyToBytes(base64url: string): ArrayBuffer {
  const base64 = (base64url + '='.repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes.buffer;
}

async function currentSubscription(): Promise<PushSubscription | null> {
  const reg = await navigator.serviceWorker.getRegistration();
  return (await reg?.pushManager.getSubscription()) ?? null;
}

export async function getPushState(): Promise<PushState> {
  if (isIos() && !isInstalled()) return 'needs-install';
  if (!supported()) return 'unsupported';
  if (!import.meta.env.PROD) return 'dev';
  if (Notification.permission === 'denied') return 'denied';
  const sub = await currentSubscription();
  if (!sub) return 'off';
  // Ativado só se a inscrição deste aparelho está guardada para QUEM está logado
  // (num celular dividido, outra conta pode ter ativado antes).
  const { data } = await supabase.from('push_subscriptions').select('id').eq('endpoint', sub.endpoint).maybeSingle();
  return data ? 'on' : 'off';
}

export async function enablePush(): Promise<void> {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error(permission === 'denied' ? 'BLOQUEADO' : 'SEM_PERMISSAO');

  const reg = await navigator.serviceWorker.ready;
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(VAPID_PUBLIC_KEY) }));

  const keys = sub.toJSON().keys ?? {};
  const { error } = await supabase.rpc('save_push_subscription', {
    p_endpoint: sub.endpoint,
    p_p256dh: keys.p256dh ?? '',
    p_auth: keys.auth ?? '',
  });
  if (error) throw error;
}

export async function disablePush(): Promise<void> {
  const sub = await currentSubscription();
  if (!sub) return;
  const { error } = await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
  if (error) throw error;
  await sub.unsubscribe();
}

// Pede ao Supabase uma notificação de teste para os aparelhos de quem está logado.
export async function sendTestPush(): Promise<number> {
  const { data, error } = await supabase.functions.invoke('lembrete-diario', { body: { teste: true } });
  if (error) throw error;
  return (data as { enviados?: number } | null)?.enviados ?? 0;
}
