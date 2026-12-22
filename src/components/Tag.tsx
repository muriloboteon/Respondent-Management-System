import { Tag as DsTag, type TagProps as DsTagProps } from '@discuss-ds/ui'
import type { ReactNode } from 'react'
import { tone } from '@data/respondents'

/** The prototype's tag tones; `default` is a plain value (a segment, a field name). */
export type TagVariant = 'default' | 'outline' | 'feature' | 'ok' | 'mid' | 'warn' | 'danger' | 'na'

/** Each tone as a design system Tag variant: values on oat (secondary), statuses in their colour. */
const DS_VARIANT: Record<TagVariant, NonNullable<DsTagProps['variant']>> = {
  default: 'secondary',
  na: 'secondary',
  outline: 'default',
  feature: 'neutral',
  mid: 'neutral',
  ok: 'success',
  warn: 'warning',
  danger: 'destructive',
}

/**
 * The design system's Tag. "tag" (and "tag-<tone>", which colours a status dot) stay as class names,
 * so layout rules such as `.chip-list .tag` keep applying; the look comes from the DS variant.
 */
export function Tag({ variant = 'default', className, children, ...props }: Omit<DsTagProps, 'variant'> & { variant?: TagVariant; children: ReactNode }) {
  const cls = ['tag', variant !== 'default' && `tag-${variant}`, className].filter(Boolean).join(' ')
  return (
    <DsTag variant={DS_VARIANT[variant]} className={cls} {...props}>
      {children}
    </DsTag>
  )
}

/** Status tag whose colour comes from the status label (done / in flight / needs attention / not applicable). */
export function StatusTag({ status, prefix = '', variant }: {
  status: string
  prefix?: string
  /** A tone other than the status label's, e.g. "Ready" as done. */
  variant?: TagVariant
}) {
  return (
    <Tag variant={variant ?? tone(status)}>
      <span className="dot" aria-hidden="true" />
      {prefix}
      {status}
    </Tag>
  )
}
