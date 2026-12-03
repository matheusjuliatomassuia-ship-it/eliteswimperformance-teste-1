
import { Group } from './types';

/**
 * Converte string de tempo (MM:SS.CC ou SS.CC) para segundos (number)
 */
export const timeToSeconds = (timeStr: string): number => {
  if (!timeStr || timeStr === '--:--.--' || timeStr === '00:00.00') return Infinity;
  
  const cleanStr = timeStr.replace(/\./g, ':');
  const parts = cleanStr.split(':');
  
  if (parts.length === 3) {
    const [m, s, c] = parts;
    return parseInt(m) * 60 + parseInt(s) + parseFloat(`0.${c}`);
  }
  
  if (parts.length === 2) {
    const [s, c] = parts;
    return parseInt(s) * 60 + parseFloat(`0.${c}`);
  }

  return parseFloat(timeStr) || Infinity;
};

// Escala de cor da urina com 8 tons (tabela de Armstrong): 1 a 3 = hidratado; 4 ou mais = beber mais água
export const URINE_COLORS = ['#fdfde0', '#fbf7a8', '#f8ec6c', '#f2db3c', '#e5c21f', '#cc9d12', '#a87a0c', '#7a5a14'];

// Categorias da natação (CBDA/FAP). A do atleta é calculada pela data de
// nascimento (src/utils/category.ts); o técnico pode corrigir.
export const MOCK_GROUPS: Group[] = [
  { id: 'premirim', name: 'PRÉ-MIRIM' },
  { id: 'mirim1', name: 'MIRIM 1' },
  { id: 'mirim2', name: 'MIRIM 2' },
  { id: 'petiz1', name: 'PETIZ 1' },
  { id: 'petiz2', name: 'PETIZ 2' },
  { id: 'infantil1', name: 'INFANTIL 1' },
  { id: 'infantil2', name: 'INFANTIL 2' },
  { id: 'juvenil1', name: 'JUVENIL 1' },
  { id: 'juvenil2', name: 'JUVENIL 2' },
  { id: 'junior1', name: 'JÚNIOR 1' },
  { id: 'junior2', name: 'JÚNIOR 2' },
  { id: 'senior', name: 'SÊNIOR' }
];

// Converte a categoria escrita no perfil ("Juvenil 2", "JÚNIOR 1") no código da lista ("juvenil2", "junior1").
// Devolve '' quando não reconhece.
export const normalizeCategory = (text: string | null | undefined): string => {
  const key = (text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  return MOCK_GROUPS.some(g => g.id === key) ? key : '';
};

// Nome da categoria para mostrar na tela ("juvenil2" vira "JUVENIL 2")
export const categoryName = (id: string | null | undefined): string =>
  MOCK_GROUPS.find(g => g.id === id)?.name || id || '';
