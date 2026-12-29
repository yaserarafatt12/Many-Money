import React from 'react';
import {
  ArrowLeftRight,
  Briefcase,
  Car,
  Coffee,
  Gamepad2,
  Gift,
  GraduationCap,
  HeartPulse,
  Package,
  ShoppingBag,
  Sparkles,
  Wallet,
  Zap,
} from 'lucide-react';

// Rich Apple-style gradient pairs per category
export const CATEGORY_ACCENTS: Record<string, string> = {
  'cat-makanan': '#F59E0B',
  'cat-pendidikan': '#6366F1',
  'cat-kebutuhan': '#0EA5E9',
  'cat-transport': '#3B82F6',
  'cat-kesehatan': '#F43F5E',
  'cat-hiburan': '#A855F7',
  'cat-belanja': '#EC4899',
  'cat-lainnya-exp': '#64748B',
  'cat-gaji': '#10B981',
  'cat-kiriman': '#14B8A6',
  'cat-bonus': '#3B82F6',
  'cat-lainnya-inc': '#22C55E',
};

const CATEGORY_GRADIENTS: Record<string, [string, string]> = {
  'cat-makanan': ['#FBBF24', '#EA580C'],
  'cat-pendidikan': ['#818CF8', '#4F46E5'],
  'cat-kebutuhan': ['#38BDF8', '#0284C7'],
  'cat-transport': ['#60A5FA', '#2563EB'],
  'cat-kesehatan': ['#FB7185', '#E11D48'],
  'cat-hiburan': ['#C084FC', '#9333EA'],
  'cat-belanja': ['#F472B6', '#DB2777'],
  'cat-lainnya-exp': ['#94A3B8', '#475569'],
  'cat-gaji': ['#34D399', '#059669'],
  'cat-kiriman': ['#2DD4BF', '#0D9488'],
  'cat-bonus': ['#60A5FA', '#2563EB'],
  'cat-lainnya-inc': ['#4ADE80', '#16A34A'],
};

export const CategoryIcon: React.FC<{
  categoryId?: string;
  isTransfer?: boolean;
  className?: string;
  strokeWidth?: number;
}> = ({ categoryId, isTransfer, className = 'w-[18px] h-[18px]', strokeWidth = 2.2 }) => {
  if (isTransfer) return <ArrowLeftRight className={className} strokeWidth={strokeWidth} />;
  switch (categoryId) {
    case 'cat-makanan':
      return <Coffee className={className} strokeWidth={strokeWidth} />;
    case 'cat-pendidikan':
      return <GraduationCap className={className} strokeWidth={strokeWidth} />;
    case 'cat-kebutuhan':
      return <Zap className={className} strokeWidth={strokeWidth} />;
    case 'cat-transport':
      return <Car className={className} strokeWidth={strokeWidth} />;
    case 'cat-kesehatan':
      return <HeartPulse className={className} strokeWidth={strokeWidth} />;
    case 'cat-hiburan':
      return <Gamepad2 className={className} strokeWidth={strokeWidth} />;
    case 'cat-belanja':
      return <ShoppingBag className={className} strokeWidth={strokeWidth} />;
    case 'cat-kiriman':
      return <Wallet className={className} strokeWidth={strokeWidth} />;
    case 'cat-gaji':
      return <Briefcase className={className} strokeWidth={strokeWidth} />;
    case 'cat-bonus':
      return <Gift className={className} strokeWidth={strokeWidth} />;
    case 'cat-lainnya-inc':
      return <Sparkles className={className} strokeWidth={strokeWidth} />;
    default:
      return <Package className={className} strokeWidth={strokeWidth} />;
  }
};

export const CategoryBadge: React.FC<{
  categoryId?: string;
  type?: 'income' | 'expense' | 'transfer';
  size?: 'sm' | 'md';
}> = ({ categoryId, type = 'expense', size = 'md' }) => {
  const dim = size === 'sm' ? 'w-8 h-8 rounded-[10px]' : 'w-10 h-10 rounded-[12px]';
  const iconCls = size === 'sm' ? 'w-[15px] h-[15px]' : 'w-[19px] h-[19px]';
  const [from, to] =
    type === 'transfer'
      ? ['#38BDF8', '#2563EB']
      : (categoryId && CATEGORY_GRADIENTS[categoryId]) || ['#94A3B8', '#475569'];

  return (
    <div
      className={`${dim} flex items-center justify-center shrink-0 text-white`}
      style={{
        background: `linear-gradient(145deg, ${from} 0%, ${to} 100%)`,
        boxShadow: `inset 0 1px 0 rgba(255,255,255,0.32), 0 4px 10px -2px ${to}66`,
      }}
    >
      <CategoryIcon
        categoryId={categoryId}
        isTransfer={type === 'transfer'}
        className={iconCls}
        strokeWidth={2.25}
      />
    </div>
  );
};
