import React from 'react'
import { Loader2 } from 'lucide-react'
import { cn } from '../../lib/utils'

export function Button({
  children,
  className,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  type = 'button',
  icon: Icon,
  ...props
}) {
  const baseStyles =
    'inline-flex items-center justify-center font-medium transition-all select-none whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-wwi-dark focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none rounded-md cursor-pointer'

  const variants = {
    primary: 'bg-wwi-dark text-white hover:bg-black active:bg-neutral-900 border border-transparent shadow-sm',
    secondary: 'bg-neutral-100 text-wwi-text border border-neutral-200 hover:bg-neutral-200/80 hover:border-neutral-300 active:bg-neutral-200',
    outline: 'bg-white border border-neutral-300 text-wwi-text hover:bg-neutral-100 hover:border-neutral-400 active:bg-neutral-200/70',
    ghost: 'bg-neutral-50 text-neutral-700 border border-neutral-200/80 hover:bg-neutral-100 hover:text-black hover:border-neutral-300 active:bg-neutral-200/70',
    danger: 'bg-red-600 text-white hover:bg-red-700 active:bg-red-800 border border-transparent shadow-sm',
    dangerOutline: 'bg-white text-red-600 border border-red-200 hover:bg-red-50 hover:border-red-300',
  }

  const sizes = {
    xs: 'text-[11px] px-2.5 py-1 h-7 gap-1.5',
    sm: 'text-xs px-3 py-1.5 h-8 gap-1.5',
    md: 'text-xs px-3.5 py-2 h-9 gap-2',
    lg: 'text-sm px-4 py-2.5 h-10 gap-2.5',
  }

  const iconClass = size === 'xs' ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0'

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(baseStyles, variants[variant] || variants.primary, sizes[size] || sizes.md, className)}
      {...props}
    >
      {loading ? (
        <Loader2 className={cn(iconClass, 'animate-spin')} />
      ) : Icon ? (
        <Icon className={iconClass} />
      ) : null}
      {children}
    </button>
  )
}
