// Vídeos do Vídeo Lab no Supabase Storage (balde privado "videos").
// Caminho: <id do atleta>/<nome único>.<extensão>
// O atleta vê os dele; o técnico da equipe envia, vê e apaga (regras do 006_videos.sql).
import { supabase } from '../supabaseSync';

export const MAX_VIDEO_MB = 50; // limite por arquivo do plano grátis
export const VIDEO_PREFIX = 'storage:'; // como o caminho fica guardado na análise

const fail = (context: string, message: string) => console.error(`[SwimPerformance] ${context}:`, message);

// Envia o vídeo e devolve o caminho, ou { error }
export async function uploadVideo(athleteId: string, file: File): Promise<{ path: string } | { error: string }> {
  if (!file.type.startsWith('video/')) return { error: 'Escolha um arquivo de vídeo.' };
  if (file.size > MAX_VIDEO_MB * 1024 * 1024) {
    const mb = (file.size / 1024 / 1024).toFixed(0);
    return { error: `O vídeo tem ${mb} MB e o limite é ${MAX_VIDEO_MB} MB. Corte só o trecho que interessa (o editor do celular faz isso) ou grave em 720p.` };
  }
  const ext = (file.name.split('.').pop() || 'mp4').toLowerCase().replace(/[^a-z0-9]/g, '') || 'mp4';
  const path = `${athleteId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from('videos').upload(path, file, { contentType: file.type, upsert: false });
  if (error) {
    fail('Erro ao enviar vídeo', error.message);
    return { error: 'Não foi possível enviar o vídeo. Confira a conexão e tente de novo.' };
  }
  return { path };
}

// Link temporário (1 hora) para tocar o vídeo
export async function videoLink(path: string): Promise<string | null> {
  const { data, error } = await supabase.storage.from('videos').createSignedUrl(path, 3600);
  if (error || !data) {
    fail('Erro ao abrir vídeo', error?.message || 'sem link');
    return null;
  }
  return data.signedUrl;
}

export async function deleteVideo(path: string): Promise<string | null> {
  const { error } = await supabase.storage.from('videos').remove([path]);
  if (error) {
    fail('Erro ao apagar vídeo', error.message);
    return 'Não foi possível apagar o arquivo do vídeo.';
  }
  return null;
}
