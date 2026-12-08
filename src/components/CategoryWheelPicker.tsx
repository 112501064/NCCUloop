import React from 'react';
import { Language } from '../types';
import {
  PrimaryTaskCategory,
  EIGHT_TASK_CATEGORIES,
} from '../utils/categories';
import {
  Car,
  Globe,
  GraduationCap,
  Layers,
  SearchCheck,
  Share2,
  ShoppingBag,
  Siren,
  Users,
} from 'lucide-react';
import { WheelPicker, WheelPickerOption } from './WheelPicker';

interface CategoryWheelPickerProps {
  value: PrimaryTaskCategory;
  onChange: (category: PrimaryTaskCategory) => void;
  disabled?: boolean;
  lang: Language;
}

function getWheelIcon(cat: PrimaryTaskCategory, active: boolean): React.ReactNode {
  const cls =
    cat === 'emergency'
      ? active
        ? 'w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0'
        : 'w-3.5 h-3.5 text-rose-400 dark:text-rose-500 shrink-0'
      : active
        ? 'w-4 h-4 text-slate-900 dark:text-slate-50 shrink-0'
        : 'w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0';

  switch (cat) {
    case 'leftovers':
      return <Share2 className={cls} strokeWidth={1.8} />;
    case 'emergency':
      return <Siren className={cls} strokeWidth={1.8} />;
    case 'lost_found':
      return <SearchCheck className={cls} strokeWidth={1.8} />;
    case 'marketplace':
      return <ShoppingBag className={cls} strokeWidth={1.8} />;
    case 'traffic':
      return <Car className={cls} strokeWidth={1.8} />;
    case 'group_buy':
      return <Users className={cls} strokeWidth={1.8} />;
    case 'tutor':
      return <GraduationCap className={cls} strokeWidth={1.8} />;
    case 'online_survey':
      return <Globe className={cls} strokeWidth={1.8} />;
    case 'other':
      return <Layers className={cls} strokeWidth={1.8} />;
  }
}

export const CategoryWheelPicker: React.FC<CategoryWheelPickerProps> = ({
  value,
  onChange,
  disabled = false,
  lang,
}) => {
  const options: WheelPickerOption<PrimaryTaskCategory>[] = EIGHT_TASK_CATEGORIES.map(
    (cat) => ({
      id: cat.id,
      label: lang === 'zh' ? cat.labelZh : cat.labelEn,
      desc: lang === 'zh' ? cat.shortDescZh : cat.shortDescEn,
      icon: getWheelIcon(cat.id, cat.id === value),
    })
  );

  return (
    <WheelPicker
      options={options}
      value={value}
      onChange={onChange}
      disabled={disabled}
      ariaLabel={lang === 'zh' ? '任務分類滾動輪盤' : 'Task Category Wheel'}
    />
  );
};
