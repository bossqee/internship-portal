'use client';

import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { RippleButton, RippleButtonRipples } from '@animate-ui/react/primitives/buttons/ripple';
import { cn } from '@/lib/utils';

const VARIANT_CLASSES = {
  primary: 'bg-[#006B5E] text-white hover:bg-[#008575] shadow-sm',
  tertiary: 'bg-[#C2410C] text-white hover:bg-[#EA580C] shadow-sm',
  secondary: 'bg-[#CCFBF1] text-[#003D35] hover:bg-[#99F6E4]',
  outline:
    'border border-[#CBD5E1] bg-white text-[#0F172A] hover:border-[#006B5E] hover:bg-[#EDF5F3] hover:text-[#006B5E]',
  ghostLight: 'border border-white/25 bg-white/10 text-white hover:bg-white/20',
  white: 'bg-white text-[#006B5E] hover:bg-[#EDF5F3] shadow-sm',
  danger: 'bg-[#DC2626] text-white hover:bg-[#B91C1C] shadow-sm',
};

const RIPPLE_COLORS = {
  primary: 'rgba(255, 255, 255, 0.35)',
  tertiary: 'rgba(255, 255, 255, 0.35)',
  secondary: 'rgba(0, 107, 94, 0.22)',
  outline: 'rgba(0, 107, 94, 0.16)',
  ghostLight: 'rgba(255, 255, 255, 0.28)',
  white: 'rgba(0, 107, 94, 0.18)',
  danger: 'rgba(255, 255, 255, 0.35)',
};

const SIZE_CLASSES = {
  sm: 'h-9 px-4 text-xs',
  md: 'h-11 px-5 text-sm',
  lg: 'h-12 px-6 text-sm',
};

const BASE_CLASSES =
  'inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-colors disabled:pointer-events-none disabled:opacity-60';

export function ActionButton({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  className,
  children,
  type = 'button',
  ...props
}) {
  return (
    <RippleButton
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      hoverScale={1}
      className={cn(BASE_CLASSES, VARIANT_CLASSES[variant], SIZE_CLASSES[size], className)}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" /> : null}
      {children}
      <RippleButtonRipples color={RIPPLE_COLORS[variant] || RIPPLE_COLORS.primary} />
    </RippleButton>
  );
}

export function ActionLink({
  href,
  variant = 'primary',
  size = 'md',
  className,
  children,
  onClick,
  ...props
}) {
  return (
    <RippleButton
      asChild
      hoverScale={1}
      className={cn(BASE_CLASSES, VARIANT_CLASSES[variant], SIZE_CLASSES[size], className)}
      {...props}
    >
      <Link href={href} onClick={onClick}>
        {children}
        <RippleButtonRipples color={RIPPLE_COLORS[variant] || RIPPLE_COLORS.primary} />
      </Link>
    </RippleButton>
  );
}
