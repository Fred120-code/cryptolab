import { useId, type JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

/**
 * Propriétés attendues par le composant `CiphertextField`.
 */
export interface CiphertextFieldProps {
  /** Valeur courante du cryptogramme saisi */
  value: string;
  /** Fonction de rappel appelée lors de la modification du texte */
  onChange: (value: string) => void;
  /** Longueur maximale autorisée en caractères */
  maxLength: number;
  /** Nombre de lettres normalisées effectivement analysées */
  letterCount: number;
  /** Affiche une notice lorsque des caractères non alphabétiques ou accentués sont ignorés */
  normalizedNotice: boolean;
}

/**
 * Champ de saisie de cryptogramme partagé entre les outils de cryptanalyse.
 *
 * Affiche le compteur de lettres analysées, la limite maximale et une notice optionnelle
 * sur l'ignorance des espaces, accents et signes de ponctuation.
 *
 * @param props Propriétés du champ et informations de comptage.
 */
export function CiphertextField({
  value,
  onChange,
  maxLength,
  letterCount,
  normalizedNotice,
}: CiphertextFieldProps): JSX.Element {
  const { t } = useTranslation();
  const textareaId = useId();
  const counterId = useId();
  const maxLengthId = useId();
  const noticeId = useId();

  const describedBy = normalizedNotice
    ? `${counterId} ${maxLengthId} ${noticeId}`
    : `${counterId} ${maxLengthId}`;

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={textareaId}>{t('cryptanalysis.ciphertextLabel')}</Label>
      <Textarea
        id={textareaId}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={3}
        maxLength={maxLength}
        aria-describedby={describedBy}
        spellCheck={false}
        autoComplete="off"
        placeholder={t('cryptanalysis.ciphertextPlaceholder')}
        className="font-mono text-base md:text-sm"
      />
      <p id={counterId} className="text-xs text-muted-foreground">
        {t('cryptanalysis.letterCount', { count: letterCount })}
      </p>
      <p id={maxLengthId} className="text-xs text-muted-foreground">
        {t('cryptanalysis.maxLength', { max: maxLength })}
      </p>
      {normalizedNotice && (
        <p id={noticeId} className="text-xs text-muted-foreground">
          {t('cryptanalysis.normalizedNotice')}
        </p>
      )}
    </div>
  );
}
