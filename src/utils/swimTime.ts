// Máscara para digitar tempos de natação no formato MM:SS.CC (ex.: 00:56.45).
// O atleta digita os 6 números NA ORDEM em que se lê (da esquerda para a
// direita) e a pontuação aparece sozinha:
//   "00"     -> "00"
//   "0056"   -> "00:56"
//   "005645" -> "00:56.45"
//   "010245" -> "01:02.45"
// O apagar tira o último número, sem empurrar os outros.
export function maskSwimTime(raw: string): string {
  const d = raw.replace(/\D/g, '').slice(0, 6); // só números, no máximo 6 (MM SS CC)
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}:${d.slice(2)}`;
  return `${d.slice(0, 2)}:${d.slice(2, 4)}.${d.slice(4)}`;
}

// Texto de ajuda padrão para os campos de tempo
export const SWIM_TIME_HINT = 'Digite os 6 números na ordem: 005645 vira 00:56.45 (minutos, segundos e centésimos).';

// Confere se o tempo é válido: segundos de 00 a 59 e maior que zero
export function isValidSwimTime(time: string): boolean {
  const match = /^(\d{2}):(\d{2})\.(\d{2})$/.exec(time);
  if (!match) return false;
  const [, mm, ss, cc] = match;
  if (Number(ss) > 59) return false;
  return Number(mm) * 6000 + Number(ss) * 100 + Number(cc) > 0;
}
