import { permutationAlgorithm } from '@/algorithms';
import { normalizeLetters } from '@/utils/text';
import type { AnalysisLanguage, LanguageChoice } from './languages';
import { assessConfidence, bestScore } from './scoring';

/**
 * Taille minimale de bloc prise en charge par l'analyse de permutation.
 */
export const MIN_ANALYSIS_BLOCK_SIZE = 2;

/**
 * Taille maximale de bloc prise en charge par l'analyse de permutation.
 */
export const MAX_ANALYSIS_BLOCK_SIZE = 6;

/**
 * Nombre maximal de lettres utilisées pour évaluer statistiquement chaque candidat.
 */
export const SCORING_SAMPLE_LETTERS = 120;

/**
 * Hypothèse de déchiffrement pour une permutation donnée.
 */
export interface PermutationCandidate {
  /** Permutation candidate en base 1 */
  permutation: number[];
  /** Représentation textuelle compacte (ex. `'2,4,1,3'`) */
  label: string;
  /** Texte complet obtenu après déchiffrement */
  text: string;
  /** Langue ayant obtenu le meilleur score sur l'échantillon */
  language: AnalysisLanguage;
  /** Score combiné de plausibilité */
  score: number;
  /** Proportion de lettres couvertes par des mots courants sur l'échantillon (0 à 1) */
  coverage: number;
  /** Indice de lisibilité normalisé entre 0 et 100 sur l'ensemble des candidats */
  readability: number;
  /** Rang dans le classement (1 = meilleur) */
  rank: number;
}

/**
 * Résultat complet d'une analyse de cryptogramme par permutation de blocs.
 */
export type PermutationAnalysis =
  | { status: 'empty'; letterCount: 0 }
  | { status: 'badLength'; letterCount: number; blockSize: number; validSizes: number[] }
  | {
      status: 'ok';
      letterCount: number;
      blockSize: number;
      total: number;
      candidates: PermutationCandidate[];
      ranking: number[];
      margin: number;
      confidence: 'enough' | 'limited';
    };

function assertValidBlockSize(n: number): void {
  if (!Number.isInteger(n) || n < MIN_ANALYSIS_BLOCK_SIZE || n > MAX_ANALYSIS_BLOCK_SIZE) {
    throw new Error(
      `Taille de bloc invalide (${n}) : attendu un entier entre ${MIN_ANALYSIS_BLOCK_SIZE} et ${MAX_ANALYSIS_BLOCK_SIZE}.`,
    );
  }
}

/**
 * Génère toutes les permutations de `[1..n]` en base 1 dans l'ordre lexicographique.
 *
 * @param n Taille de bloc (entier entre {@link MIN_ANALYSIS_BLOCK_SIZE} et {@link MAX_ANALYSIS_BLOCK_SIZE}).
 * @returns Tableau de `n!` permutations.
 */
export function generatePermutations(n: number): number[][] {
  assertValidBlockSize(n);

  const result: number[][] = [];
  const current: number[] = [];
  const used = new Array<boolean>(n + 1).fill(false);

  function backtrack(): void {
    if (current.length === n) {
      result.push([...current]);
      return;
    }
    for (let v = 1; v <= n; v++) {
      if (used[v]) continue;
      used[v] = true;
      current.push(v);
      backtrack();
      current.pop();
      used[v] = false;
    }
  }

  backtrack();
  return result;
}

/**
 * Retourne les diviseurs de `letterCount` compris entre {@link MIN_ANALYSIS_BLOCK_SIZE}
 * et {@link MAX_ANALYSIS_BLOCK_SIZE}, par ordre croissant.
 *
 * @param letterCount Nombre de lettres normalisées du cryptogramme.
 * @returns Liste ordonnée des tailles de bloc compatibles.
 */
export function validBlockSizes(letterCount: number): number[] {
  if (letterCount <= 0) return [];
  const sizes: number[] = [];
  for (let size = MIN_ANALYSIS_BLOCK_SIZE; size <= MAX_ANALYSIS_BLOCK_SIZE; size++) {
    if (letterCount % size === 0) {
      sizes.push(size);
    }
  }
  return sizes;
}

/**
 * Analyse un cryptogramme par force brute sur toutes les permutations d'une taille de bloc donnée.
 *
 * @param ciphertext Cryptogramme à analyser.
 * @param blockSize Taille de bloc (entier entre {@link MIN_ANALYSIS_BLOCK_SIZE} et {@link MAX_ANALYSIS_BLOCK_SIZE}).
 * @param choice Langue attendue ou `'auto'` pour la détection automatique.
 * @returns Résultat structuré (`empty`, `badLength` ou `ok` avec candidats et classement).
 */
export function analyzePermutation(
  ciphertext: string,
  blockSize: number,
  choice: LanguageChoice,
): PermutationAnalysis {
  assertValidBlockSize(blockSize);

  const letters = normalizeLetters(ciphertext);
  if (letters.length === 0) {
    return { status: 'empty', letterCount: 0 };
  }

  if (letters.length % blockSize !== 0) {
    return {
      status: 'badLength',
      letterCount: letters.length,
      blockSize,
      validSizes: validBlockSizes(letters.length),
    };
  }

  const perms = generatePermutations(blockSize);
  const raw: {
    permutation: number[];
    label: string;
    text: string;
    language: AnalysisLanguage;
    score: number;
    coverage: number;
  }[] = [];

  for (const permutation of perms) {
    const text = permutationAlgorithm.decrypt(letters, { permutation });
    const scored = bestScore(text.slice(0, SCORING_SAMPLE_LETTERS), choice);
    raw.push({
      permutation,
      label: permutation.join(','),
      text,
      language: scored.language,
      score: scored.score,
      coverage: scored.coverage,
    });
  }

  const ranking = raw
    .map((_, index) => index)
    .sort((a, b) => {
      const diff = raw[b]!.score - raw[a]!.score;
      return diff !== 0 ? diff : a - b;
    });

  const ranks = new Array<number>(raw.length);
  ranking.forEach((index, pos) => {
    ranks[index] = pos + 1;
  });

  let minScore = Infinity;
  let maxScore = -Infinity;
  for (const c of raw) {
    if (c.score < minScore) minScore = c.score;
    if (c.score > maxScore) maxScore = c.score;
  }
  const span = maxScore - minScore;

  const candidates: PermutationCandidate[] = raw.map((c, index) => ({
    permutation: c.permutation,
    label: c.label,
    text: c.text,
    language: c.language,
    score: c.score,
    coverage: c.coverage,
    readability: span === 0 ? 0 : Math.round((100 * (c.score - minScore)) / span),
    rank: ranks[index]!,
  }));

  const first = candidates[ranking[0]!]!;
  const second = candidates[ranking[1]!]!;
  const margin = first.score - second.score;
  const confidence = assessConfidence(margin, letters.length, first.coverage);

  return {
    status: 'ok',
    letterCount: letters.length,
    blockSize,
    total: perms.length,
    candidates,
    ranking,
    margin,
    confidence,
  };
}
