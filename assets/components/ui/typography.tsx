import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

const HEADING_CLASSES = {
  1: 'text-2xl font-semibold leading-8 text-gray-800 dark:text-white/90',
  2: 'text-xl font-semibold leading-7 text-gray-800 dark:text-white/90',
  3: 'text-lg font-semibold leading-6 text-gray-800 dark:text-white/90',
} as const;

interface HeadingProps {
  level: 1 | 2 | 3;
  id?: string;
  children: ReactNode;
  className?: string;
}

export function Heading({ level, id, children, className }: HeadingProps) {
  const Tag = `h${level}` as const;
  return (
    <Tag id={id} className={cn(HEADING_CLASSES[level], className)}>
      {children}
    </Tag>
  );
}

const TONE_CLASSES = {
  default: 'text-gray-800 dark:text-white/90',
  secondary: 'text-gray-600 dark:text-gray-400',
  success: 'text-green-700 dark:text-green-400',
  warning: 'text-amber-800 dark:text-amber-300',
  error: 'text-red-700 dark:text-red-400',
} as const;

const SIZE_CLASSES = {
  xs: 'text-xs leading-5',
  sm: 'text-sm leading-6',
  md: 'text-base leading-6',
} as const;

interface TextProps {
  as?: 'p' | 'span' | 'div';
  tone?: keyof typeof TONE_CLASSES;
  size?: keyof typeof SIZE_CLASSES;
  weight?: 'normal' | 'medium' | 'semibold';
  children: ReactNode;
  className?: string;
  'aria-busy'?: boolean | 'true' | 'false';
}

export function Text({ as: Tag = 'p', tone = 'default', size = 'sm', weight = 'normal', children, className, ...props }: TextProps) {
  return (
    <Tag className={cn(SIZE_CLASSES[size], TONE_CLASSES[tone], weight === 'medium' && 'font-medium', weight === 'semibold' && 'font-semibold', className)} {...props}>
      {children}
    </Tag>
  );
}
