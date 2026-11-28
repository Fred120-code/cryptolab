import { useDeferredValue, useMemo, useState, type JSX } from 'react';
import { ArrowLeft, Info } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { invertPermutation, permutationAlgorithm } from '@/algorithms';
import { SegmentedToggle } from '@/components/common/SegmentedToggle';
import { BestGuess } from '@/components/cryptanalysis/BestGuess';
import { CandidateTable, type CandidateRow } from '@/components/cryptanalysis/CandidateTable';
import { CiphertextField } from '@/components/cryptanalysis/CiphertextField';
import { LanguagePicker } from '@/components/cryptanalysis/LanguagePicker';
import { LabParamsCard } from '@/components/lab/LabParamsCard';
import { LabShell } from '@/components/lab/LabShell';
import { StagePlaceholder } from '@/components/lab/StagePlaceholder';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { labPath } from '@/config/routes';
import {
  MAX_ANALYSIS_BLOCK_SIZE,
  MIN_ANALYSIS_BLOCK_SIZE,
  analyzePermutation,
  hasStandout,
  type LanguageChoice,
} from '@/cryptanalysis';
import { truncateWithEllipsis } from '@/utils/text';

const MAX_CIPHERTEXT_LENGTH = 1000;
const DISPLAY_ALL_UP_TO = 120;
const TOP_ROWS = 60;

const INFORMATIQUE_CIPHER = permutationAlgorithm.encrypt('INFORMATIQUE', {
  permutation: [2, 4, 1, 3],
});
const SECURITE_CIPHER = permutationAlgorithm.encrypt('SECURITE', {
  permutation: [3, 5, 1, 4, 2],
});
const MESSAGE_CIPHER = permutationAlgorithm.encrypt('MESSAGE', {
  permutation: [3, 1, 2],
});

const BLOCK_SIZE_OPTIONS = Array.from(
  { length: MAX_ANALYSIS_BLOCK_SIZE - MIN_ANALYSIS_BLOCK_SIZE + 1 },
  (_, i) => {
    const size = String(MIN_ANALYSIS_BLOCK_SIZE + i);
    return { value: size, label: size };
  },
);

function factorial(n: number): number {
  let res = 1;
  for (let i = 2; i <= n; i++) {
    res *= i;
  }
  return res;
}

type SortMode = 'order' | 'readability';

/**
 * Outil de cryptanalyse par force brute pour le chiffre par permutation de blocs.
 *
 * Teste toutes les permutations possibles pour la taille de bloc sélectionnée,
 * applique la permutation inverse à chaque bloc et classe les textes obtenus.
 */
export function PermutationCryptanalysis(): JSX.Element {
  const { t } = useTranslation();

  const [ciphertext, setCiphertext] = useState(INFORMATIQUE_CIPHER);
  const [blockSize, setBlockSize] = useState(4);
  const [language, setLanguage] = useState<LanguageChoice>('auto');
  const [sort, setSort] = useState<SortMode>('readability');
  const [showAll, setShowAll] = useState(false);

  const deferred = useDeferredValue(ciphertext);
  const analysis = useMemo(
    () => analyzePermutation(deferred, blockSize, language),
    [deferred, blockSize, language],
  );

  const selectExample = (text: string, size: number): void => {
    setCiphertext(text);
    setBlockSize(size);
  };

  const rows: CandidateRow[] = useMemo(() => {
    if (analysis.status !== 'ok') return [];
    const ordered =
      sort === 'order'
        ? analysis.candidates
        : analysis.ranking.map((idx) => analysis.candidates[idx]!);
    const limited =
      analysis.total > DISPLAY_ALL_UP_TO && !showAll ? ordered.slice(0, TOP_ROWS) : ordered;
    return limited.map((c) => ({
      id: c.label,
      label: c.permutation.join(', '),
      text: truncateWithEllipsis(c.text, 80),
      readability: c.readability,
      rank: c.rank,
    }));
  }, [analysis, sort, showAll]);

  const bestCandidate =
    analysis.status === 'ok' ? analysis.candidates[analysis.ranking[0]!] : undefined;
  const standout = analysis.status === 'ok' && hasStandout(analysis.margin);

  return (
    <LabShell
      form={
        <LabParamsCard title={t('cryptanalysis.paramsTitle')}>
          <CiphertextField
            value={ciphertext}
            onChange={setCiphertext}
            maxLength={MAX_CIPHERTEXT_LENGTH}
            letterCount={analysis.letterCount}
            normalizedNotice={/[^A-Za-z]/.test(ciphertext)}
          />

          <div
            role="group"
            aria-label={t('cryptanalysis.examplesLabel')}
            className="flex flex-wrap gap-2"
          >
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => selectExample(INFORMATIQUE_CIPHER, 4)}
            >
              {t('cryptanalysis.permutation.examples.informatique')}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => selectExample(SECURITE_CIPHER, 5)}
            >
              {t('cryptanalysis.permutation.examples.securite')}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => selectExample(MESSAGE_CIPHER, 3)}
            >
              {t('cryptanalysis.permutation.examples.message')}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => selectExample('OEDCNEMUT', 3)}
            >
              {t('cryptanalysis.permutation.examples.td1')}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => selectExample('OBNOUJRU', 4)}
            >
              {t('cryptanalysis.permutation.examples.td2')}
            </Button>
          </div>

          <div className="flex flex-col gap-2">
            <Label>{t('cryptanalysis.permutation.blockSizeLabel')}</Label>
            <SegmentedToggle<string>
              value={String(blockSize)}
              onChange={(next) => setBlockSize(Number(next))}
              groupLabel={t('cryptanalysis.permutation.blockSizeLabel')}
              options={BLOCK_SIZE_OPTIONS}
            />
            <p className="text-xs text-muted-foreground">
              {t('cryptanalysis.permutation.countHint', {
                size: blockSize,
                count: factorial(blockSize),
              })}
            </p>
          </div>

          <LanguagePicker value={language} onChange={setLanguage} />
        </LabParamsCard>
      }
      stage={
        analysis.status === 'empty' ? (
          <StagePlaceholder message={t('cryptanalysis.permutation.empty')} />
        ) : analysis.status === 'badLength' ? (
          <StagePlaceholder
            message={
              analysis.validSizes.length > 0
                ? t('cryptanalysis.permutation.badLength', {
                    length: analysis.letterCount,
                    size: analysis.blockSize,
                    sizes: analysis.validSizes.join(', '),
                  })
                : t('cryptanalysis.permutation.badLengthNone', {
                    length: analysis.letterCount,
                  })
            }
          />
        ) : (
          <>
            <SegmentedToggle<SortMode>
              value={sort}
              onChange={setSort}
              groupLabel={t('cryptanalysis.sort.label')}
              options={[
                { value: 'order', label: t('cryptanalysis.sort.byOrder') },
                { value: 'readability', label: t('cryptanalysis.sort.byReadability') },
              ]}
            />
            <CandidateTable
              rows={rows}
              caption={t('cryptanalysis.permutation.table.caption')}
              labelHeader={t('cryptanalysis.permutation.table.permutation')}
              textHeader={t('cryptanalysis.permutation.table.text')}
              readabilityHeader={t('cryptanalysis.readability')}
              rankLabel={(rank) => t('cryptanalysis.rank', { rank })}
              hint={t('cryptanalysis.readabilityHint')}
              topCount={standout ? undefined : 0}
            />
            {analysis.total > DISPLAY_ALL_UP_TO && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-muted-foreground">
                  {t('cryptanalysis.permutation.shownCount', {
                    shown: rows.length,
                    total: analysis.total,
                  })}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11"
                  onClick={() => setShowAll((prev) => !prev)}
                >
                  {showAll
                    ? t('cryptanalysis.permutation.showTop', { count: TOP_ROWS })
                    : t('cryptanalysis.permutation.showAll', { count: analysis.total })}
                </Button>
              </div>
            )}
          </>
        )
      }
      details={
        <>
          {bestCandidate && standout && (
            <BestGuess
              heading={t('cryptanalysis.best.heading')}
              guess={t('cryptanalysis.permutation.best.value', {
                permutation: bestCandidate.permutation.join(', '),
              })}
              text={bestCandidate.text}
              meta={t('cryptanalysis.permutation.best.meta', {
                language: t(`cryptanalysis.language.${bestCandidate.language}`),
                inverse: invertPermutation(bestCandidate.permutation).join(', '),
              })}
              note={
                analysis.status === 'ok' && analysis.confidence === 'enough'
                  ? t('cryptanalysis.confidence.enough')
                  : t('cryptanalysis.confidence.limited')
              }
              confident={analysis.status === 'ok' && analysis.confidence === 'enough'}
            />
          )}

          {analysis.status === 'ok' && !standout && (
            <Card className="gap-3 py-4">
              <CardContent className="px-4">
                <div className="flex items-start gap-2 text-sm">
                  <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <p>{t('cryptanalysis.noStandout')}</p>
                </div>
              </CardContent>
            </Card>
          )}

          <Card className="gap-3 py-4">
            <CardContent className="px-4">
              <p className="text-sm text-muted-foreground">
                {t('cryptanalysis.permutation.explain')}
              </p>
            </CardContent>
          </Card>

          <div>
            <Button asChild variant="ghost" className="min-h-11">
              <Link to={labPath('permutation')}>
                <ArrowLeft className="size-5" aria-hidden="true" />
                {t('cryptanalysis.links.backToLab')}
              </Link>
            </Button>
          </div>
        </>
      }
    />
  );
}
