import React from 'react'
import { cn } from '../../lib/utils'

/**
 * Work Wizards Innovations Official Logo Lockup
 * Uses /wwi-logo-main.svg (95x58 aspect ratio) sized proportionally
 */
export function WwiLogo({
  size = 'md',
  title = 'Work Wizards Innovations',
  subtitle = null,
  showWordmark = true,
  className = '',
}) {
  const iconHeights = {
    xs: 'h-5 w-auto',
    sm: 'h-6 w-auto',
    md: 'h-8 w-auto',
    lg: 'h-10 w-auto',
  }

  const logoSrc = `${import.meta.env.BASE_URL || '/'}wwi-logo-main.svg`

  return (
    <div className={cn('inline-flex items-center gap-2.5', className)}>
      <img
        src={logoSrc}
        alt="Work Wizards Innovations Logo"
        className={cn('shrink-0 object-contain select-none', iconHeights[size] || iconHeights.md)}
      />
      {showWordmark && (
        <div className="leading-tight text-left">
          <div className="text-xs sm:text-sm font-bold tracking-tight text-wwi-text uppercase">
            {title}
          </div>
          {subtitle && (
            <div className="text-[10px] text-wwi-muted font-medium leading-tight">
              {subtitle}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
