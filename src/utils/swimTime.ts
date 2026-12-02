// Máscara para digitar tempos de natação no formato MM:SS.CC (ex.: 00:56.45).
// O atleta digita só os números e a pontuação aparece sozinha, da direita
// para a esquerda (como num cronômetro):
//   "5645"   -> "00:56.45"
//   "005820" -> "00:58.20"
//   "10245"  -> "01:02.45"
export function maskSwimTime(raw: string): string {
  // Só números, sem zeros à esquerda, no máximo 6 dígitos (MM SS CC)
  const digits = raw.replace(/\D/g, '').replace(/^0+/, '').slice(-6);
  if (!digits) return ''; // tudo zero ou vazio: deixa o campo livre para apagar
  const padded = digits.padStart(6, '0');
  return `${padded.slice(0, 2)}:${padded.slice(2, 4)}.${padded.slice(4, 6)}`;
}

// Confere se o tempo é válido: segundos de 00 a 59 e maior que zero
export function isValidSwimTime(time: string): boolean {
  const match = /^(\d{2}):(\d{2})\.(\d{2})$/.exec(time);
  if (!match) return false;
  const [, mm, ss, cc] = match;
  if (Number(ss) > 59) return false;
  return Number(mm) * 6000 + Number(ss) * 100 + Number(cc) > 0;
}
