// Política de privacidade: versão e contatos.
// Ao mudar o texto da política de forma importante, troque PRIVACY_VERSION:
// todos verão a tela de aceite de novo na próxima entrada.
export const PRIVACY_VERSION = '2026-12';

// Responsável pelos dados (controlador): a diretoria ainda vai decidir.
// Enquanto estiver vazio, a linha não aparece na tela.
export const DATA_CONTROLLER = '';

// Contato para dúvidas e pedidos sobre os dados
export const PRIVACY_CONTACT = 'equipeswimperformance@gmail.com';

// O usuário já aceitou a versão atual? (fica gravado nos dados da conta no Supabase Auth)
export const hasAcceptedPrivacy = (metadata: Record<string, unknown> | undefined | null) =>
  metadata?.privacy_version === PRIVACY_VERSION;

export const privacyAcceptance = () => ({
  privacy_version: PRIVACY_VERSION,
  privacy_accepted_at: new Date().toISOString(),
});
