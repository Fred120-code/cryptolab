import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { SegmentedToggle } from '@/components/common/SegmentedToggle';
import { Label } from '@/components/ui/label';
import type { LanguageChoice } from '@/cryptanalysis';

/**
 * Propriétés attendues par le composant `LanguagePicker`.
 */
export interface LanguagePickerProps {
  /** Langue d'analyse sélectionnée (`'auto'`, `'fr'` ou `'en'`) */
  value: LanguageChoice;
  /** Fonction de rappel appelée lors du changement de langue */
  onChange: (value: LanguageChoice) => void;
}

/**
 * Sélecteur de langue d'analyse partagé entre les outils de cryptanalyse.
 *
 * @param props Propriétés incluant le choix actif et le gestionnaire de changement.
 */
export function LanguagePicker({ value, onChange }: LanguagePickerProps): JSX.Element {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-2">
      <Label>{t('cryptanalysis.language.label')}</Label>
      <SegmentedToggle<LanguageChoice>
        value={value}
        onChange={onChange}
        groupLabel={t('cryptanalysis.language.label')}
        options={[
          { value: 'auto', label: t('cryptanalysis.language.auto') },
          { value: 'fr', label: t('cryptanalysis.language.fr') },
          { value: 'en', label: t('cryptanalysis.language.en') },
        ]}
      />
    </div>
  );
}
