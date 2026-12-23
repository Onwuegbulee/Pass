'use client'

import * as React from 'react'
import { AlertDialog as AlertDialogPrimitive } from '@base-ui/react/alert-dialog'
import { AlertTriangle, ShieldAlert } from 'lucide-react'
import { cn } from '@/lib/utils'

interface ConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  confirmLabel?: string
  cancelLabel?: string
  tone?: 'danger' | 'warning' | 'lime'
  requireReason?: boolean
  reasonLabel?: string
  reasonPlaceholder?: string
  onConfirm: (reason?: string) => void
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'warning',
  requireReason = false,
  reasonLabel = 'Reason / internal note',
  reasonPlaceholder = 'Provide context for the audit log…',
  onConfirm,
}: ConfirmDialogProps) {
  const [reason, setReason] = React.useState('')
  const [error, setError] = React.useState('')

  React.useEffect(() => {
    if (open) {
      setReason('')
      setError('')
    }
  }, [open])

  function handleConfirm() {
    if (requireReason && !reason.trim()) {
      setError('Please enter a brief reason before confirming.')
      return
    }
    onConfirm(reason.trim() || undefined)
    onOpenChange(false)
  }

  return (
    <AlertDialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialogPrimitive.Portal>
        <AlertDialogPrimitive.Backdrop className="fixed inset-0 z-[60] bg-foreground/30 backdrop-blur-[2px] transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 dark:bg-black/65" />
        <AlertDialogPrimitive.Popup className="fixed left-1/2 top-1/2 z-[60] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border bg-surface p-5 text-foreground shadow-pop outline-none transition-all duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
          <div className="flex items-start gap-3.5">
            <span
              className={cn(
                'flex size-10 shrink-0 items-center justify-center rounded-xl border',
                tone === 'danger' && 'border-error/30 bg-error/10 text-error',
                tone === 'warning' && 'border-warning/30 bg-warning/10 text-warning',
                tone === 'lime' && 'border-brand/40 bg-lime/20 text-brand-ink',
              )}
            >
              {tone === 'danger' ? (
                <ShieldAlert className="size-5" strokeWidth={1.75} />
              ) : (
                <AlertTriangle className="size-5" strokeWidth={1.75} />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <AlertDialogPrimitive.Title className="font-display text-base font-extrabold tracking-tight">
                {title}
              </AlertDialogPrimitive.Title>
              <AlertDialogPrimitive.Description className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
                {description}
              </AlertDialogPrimitive.Description>
            </div>
          </div>

          {requireReason && (
            <div className="mt-4">
              <label className="mb-1.5 block text-xs font-medium text-foreground">
                {reasonLabel} <span className="text-error">*</span>
              </label>
              <textarea
                rows={3}
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value)
                  if (error) setError('')
                }}
                placeholder={reasonPlaceholder}
                className="w-full rounded-lg border border-input bg-tonal px-3 py-2 text-[13px] text-foreground outline-none placeholder:text-subtle focus:border-brand/60"
              />
              {error && <p className="mt-1 text-xs text-error">{error}</p>}
            </div>
          )}

          <div className="mt-5 flex items-center justify-end gap-2">
            <AlertDialogPrimitive.Close className="inline-flex h-9 items-center justify-center rounded-lg border border-border bg-surface px-3.5 text-[13px] font-medium text-foreground transition-colors hover:bg-tonal">
              {cancelLabel}
            </AlertDialogPrimitive.Close>
            <button
              type="button"
              onClick={handleConfirm}
              className={cn(
                'inline-flex h-9 items-center justify-center rounded-lg px-4 text-[13px] font-semibold transition-colors',
                tone === 'danger' && 'bg-error text-white hover:bg-error/90',
                tone === 'warning' && 'bg-warning text-white hover:bg-warning/90',
                tone === 'lime' && 'bg-lime text-on-lime hover:bg-lime/85',
              )}
            >
              {confirmLabel}
            </button>
          </div>
        </AlertDialogPrimitive.Popup>
      </AlertDialogPrimitive.Portal>
    </AlertDialogPrimitive.Root>
  )
}
