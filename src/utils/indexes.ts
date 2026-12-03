// Índices oficiais (CBDA e FAP) para um tempo, uma prova e um atleta.
// Mesma regra usada no quadro de Recordes (MyTimes.tsx): idade competitiva
// pelo ano de nascimento (temporada 2026) ou, sem data, pela categoria.
import { OFFICIAL_INDICES_DATA } from '../../constants/indicesData';
import { timeToSeconds } from '../../constants';
import { ageInSeason } from './category';

export type Season = 'INV' | 'VER' | 'ANUAL';
export type PoolKey = '25m' | '50m';

export interface IndexCheck {
  org: 'CBDA' | 'FAP';
  season: Season;
  target: string;      // tempo do índice (00:58.20)
  reached: boolean;
  diff: number;        // segundos: negativo = abaixo do índice (alcançou)
  meet?: string;       // Troféus Maria Lenk / José Finkel (índice aberto, sem categoria)
}

const CATEGORY_AGE: [RegExp, number][] = [
  [/pr[eé].?mirim/, 8], [/mirim ?1/, 9], [/mirim ?2/, 10],
  [/petiz ?1/, 11], [/petiz ?2/, 12], [/infantil ?1/, 13], [/infantil ?2/, 14],
  [/juvenil ?1/, 15], [/juvenil ?2/, 16], [/j[uú]nior ?1/, 17], [/j[uú]nior ?2/, 18],
  [/s[eê]nior/, 20], [/mirim/, 10],
];

// Idade que vale para os índices: a da categoria corrigida pelo técnico, senão
// a idade na temporada (ano atual - ano de nascimento), senão 16 (padrão)
export function competitiveAge(birthDate?: string, category?: string): number {
  const cat = (category || '').toLowerCase();
  for (const [re, age] of CATEGORY_AGE) if (re.test(cat)) return age;
  return ageInSeason(birthDate) ?? 16;
}

// Tabela da temporada 2026 (Brasileiro = CBDA; Paulista = FAP), conferida pelo técnico.
export const INDEX_SEASON = 'Temporada 2026 · CBDA e FAP';

// Quem tem índice (regra confirmada pelo técnico em 03/12/2026):
//   Pré-Mirim e Mirim (até 10 anos): não têm campeonato, sem índice;
//   Petiz (11 e 12): só o Paulista (FAP);
//   Infantil em diante (13+): Brasileiro (CBDA) da categoria, Paulista e também os
//   Troféus Maria Lenk e José Finkel (índices abertos, valem para qualquer idade a partir do Infantil).
//   O Sênior não tem Brasileiro de categoria: usa o Paulista do Júnior 2 (mesmo índice) e Lenk/Finkel.
export const MIN_AGE_FAP = 11;
export const MIN_AGE_CBDA = 13;
export const SENIOR_AGE = 20;

// Colunas dos Troféus na tabela da CBDA
export const ELITE_MEETS = [
  { name: 'Maria Lenk', short: 'LENK', col: 10 },
  { name: 'José Finkel', short: 'FINKEL', col: 11 },
];

// Coluna da tabela de índices; null = essa federação não tem índice para a idade
export function indexColumn(org: 'CBDA' | 'FAP', age: number, season: 'INV' | 'VER', pool: PoolKey): number | null {
  if (org === 'CBDA' && age < MIN_AGE_CBDA) return null;
  if (org === 'FAP' && age < MIN_AGE_FAP) return null;
  if (org === 'CBDA') {
    if (age <= 13) return season === 'INV' ? 0 : 1;
    if (age === 14) return season === 'INV' ? 2 : 3;
    if (age === 15) return season === 'INV' ? 4 : 5;
    if (age === 16) return season === 'INV' ? 6 : 7;
    if (age === 17) return 8;
    if (age < SENIOR_AGE) return 9;
    return null; // Sênior: só Lenk e Finkel (ver ELITE_MEETS)
  }
  if (age <= 11) return season === 'INV' ? 0 : 1;
  if (age === 12) return season === 'INV' ? 2 : 3;
  if (age === 13) return season === 'INV' ? 4 : 5;
  if (age === 14) return season === 'INV' ? 6 : 7;
  if (age === 15) return season === 'INV' ? 8 : 9;
  if (age === 16) return season === 'INV' ? 10 : 11;
  if (age === 17) return 12;
  return 13;
}

// Confere o tempo contra os índices das duas federações nas duas temporadas.
// Índices que valem o ano todo (Júnior/Sênior) aparecem uma vez só.
export function checkIndexes(time: string, event: string, pool: PoolKey, gender: 'M' | 'F', age: number): IndexCheck[] {
  const seconds = timeToSeconds(time);
  if (!seconds) return [];
  const result: IndexCheck[] = [];
  (['FAP', 'CBDA'] as const).forEach((org) => {
    const row: string[] | undefined = OFFICIAL_INDICES_DATA[org]?.[gender]?.[pool]?.[event];
    if (!row) return;
    const inv = indexColumn(org, age, 'INV', pool);
    const ver = indexColumn(org, age, 'VER', pool);
    if (inv == null || ver == null) return; // sem índice dessa federação para a idade
    const cols: [Season, number][] = inv === ver ? [['ANUAL', inv]] : [['INV', inv], ['VER', ver]];
    cols.forEach(([season, col]) => {
      const target = row[col];
      if (!target || target === '---') return;
      const diff = Math.round((seconds - timeToSeconds(target)) * 100) / 100;
      result.push({ org, season, target, reached: diff <= 0, diff });
    });
  });
  // Troféus Maria Lenk e José Finkel: do Infantil em diante
  const cbdaRow: string[] | undefined = OFFICIAL_INDICES_DATA.CBDA?.[gender]?.[pool]?.[event];
  if (cbdaRow && age >= MIN_AGE_CBDA) {
    ELITE_MEETS.forEach((m) => {
      const target = cbdaRow[m.col];
      if (!target || target === '---') return;
      const diff = Math.round((seconds - timeToSeconds(target)) * 100) / 100;
      result.push({ org: 'CBDA', season: 'ANUAL', target, reached: diff <= 0, diff, meet: m.name });
    });
  }
  return result;
}

export function categoryLabel(age: number): string {
  if (age <= 8) return 'Pré-Mirim';
  if (age === 9) return 'Mirim 1';
  if (age === 10) return 'Mirim 2';
  if (age === 11) return 'Petiz 1';
  if (age === 12) return 'Petiz 2';
  if (age === 13) return 'Infantil 1';
  if (age === 14) return 'Infantil 2';
  if (age === 15) return 'Juvenil 1';
  if (age === 16) return 'Juvenil 2';
  if (age === 17) return 'Júnior 1';
  if (age <= 19) return 'Júnior 2';
  return 'Sênior';
}

export const SEASON_LABEL: Record<Season, string> = { INV: 'Inverno', VER: 'Verão', ANUAL: 'ano todo' };
