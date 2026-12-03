// Login, cadastro e perfil usando o Supabase Auth.
// As senhas ficam guardadas pelo próprio Supabase (com hash); o app nunca as armazena.
import { supabase } from './supabaseSync';
import { UserRole } from '../types';

export interface ProfileRow {
  id: string;
  full_name: string;
  role: 'athlete' | 'coach';
  birth_date: string | null;
  gender: 'M' | 'F' | null;
  club: string | null;
  category: string | null;
  state: string | null;
  country: string | null;
  avatar_url: string | null;
}

// Campos do perfil que o próprio usuário pode alterar (o papel não entra aqui).
export type ProfileUpdate = Partial<Omit<ProfileRow, 'id' | 'role'>>;

export const roleFromDb = (role: string | null | undefined): UserRole =>
  role === 'coach' ? 'Coach' : 'Athlete';

// Traduz os erros mais comuns do Supabase para mensagens em português.
export function translateAuthError(error: { message?: string; code?: string } | null): string {
  if (!error) return '';
  const code = error.code || '';
  const msg = (error.message || '').toLowerCase();

  if (code === 'invalid_credentials' || msg.includes('invalid login credentials'))
    return 'E-mail ou senha incorretos.';
  if (code === 'user_already_exists' || msg.includes('already registered'))
    return 'Este e-mail já tem conta. Use a aba Entrar.';
  if (code === 'weak_password' || msg.includes('password should be'))
    return 'A senha precisa ter pelo menos 8 caracteres.';
  if (code === 'email_address_invalid' || msg.includes('invalid format'))
    return 'E-mail inválido.';
  if (code === 'over_request_rate_limit' || code === 'over_email_send_rate_limit' || msg.includes('rate limit'))
    return 'Muitas tentativas. Aguarde alguns minutos e tente de novo.';
  if (msg.includes('current password'))
    return 'A senha atual está incorreta.';
  if (code === 'same_password' || msg.includes('should be different'))
    return 'A nova senha precisa ser diferente da atual.';
  if (code === 'email_not_confirmed' || msg.includes('email not confirmed'))
    return 'Confirme seu e-mail antes de entrar: abra o link que enviamos para você.';
  if (code === 'otp_expired' || msg.includes('expired'))
    return 'O link expirou. Peça um novo.';
  if (msg.includes('failed to fetch') || msg.includes('network'))
    return 'Sem conexão com o servidor. Verifique sua internet.';
  return 'Não foi possível concluir. Tente novamente.';
}

// Endereço para onde os links dos e-mails (confirmação e troca de senha) levam:
// o próprio site, no endereço em que está aberto (local ou Netlify)
const siteUrl = () => window.location.origin;

// Cadastro. Com a confirmação de e-mail ligada, a conta só entra depois que a
// pessoa abre o link do e-mail (needsConfirmation = true).
export async function signUp(name: string, email: string, password: string, role: UserRole) {
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: {
      // Lidos pelo banco para criar o perfil automaticamente (ver supabase/schema.sql)
      data: { full_name: name.trim(), role: role === 'Coach' ? 'coach' : 'athlete' },
      emailRedirectTo: siteUrl(),
    },
  });
  if (error) return { error: translateAuthError(error), needsConfirmation: false };
  return { error: null, needsConfirmation: !data.session };
}

// Reenvia o e-mail de confirmação do cadastro
export async function resendConfirmation(email: string) {
  const { error } = await supabase.auth.resend({ type: 'signup', email: email.trim(), options: { emailRedirectTo: siteUrl() } });
  return error ? translateAuthError(error) : null;
}

// "Esqueci a senha": manda um e-mail com link para criar uma senha nova.
// Por segurança, a tela sempre diz "se o e-mail tiver conta, enviamos o link"
// (assim ninguém descobre quais e-mails estão cadastrados).
export async function requestPasswordReset(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: siteUrl() });
  return error ? translateAuthError(error) : null;
}

// Define a senha nova (a pessoa entrou pelo link do e-mail de troca de senha)
export async function setNewPassword(password: string) {
  const { error } = await supabase.auth.updateUser({ password });
  return error ? translateAuthError(error) : null;
}

export async function signIn(email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  return error ? translateAuthError(error) : null;
}

export async function signOut() {
  await supabase.auth.signOut();
}

export async function fetchProfile(userId: string): Promise<ProfileRow | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, role, birth_date, gender, club, category, state, country, avatar_url')
    .eq('id', userId)
    .maybeSingle();
  if (error) {
    console.error('[SwimPerformance] Erro ao carregar perfil:', error.message);
    return null;
  }
  return data as ProfileRow | null;
}

export async function updateProfile(userId: string, fields: ProfileUpdate) {
  const { error } = await supabase.from('profiles').update(fields).eq('id', userId);
  if (error) console.error('[SwimPerformance] Erro ao salvar perfil:', error.message);
  return error ? 'Não foi possível salvar o perfil.' : null;
}

export async function changePassword(currentPassword: string, newPassword: string) {
  const { error } = await supabase.auth.updateUser({
    password: newPassword,
    current_password: currentPassword,
  });
  return error ? translateAuthError(error) : null;
}
