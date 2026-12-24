'use client'

import { useRef, useState } from 'react'
import { ImagePlus, Loader2, RefreshCw, Trash2, Upload } from 'lucide-react'
import { toast } from 'sonner'

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_BYTES = 5 * 1024 * 1024

export function BannerUpload({
  orgId,
  value,
  onChange,
}: {
  orgId: string
  value: string
  onChange: (url: string, publicId?: string) => void
}) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState('')
  const [publicId, setPublicId] = useState('')

  async function processFile(file: File) {
    setError('')
    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('Unsupported format. Please upload a JPG, PNG, or WebP image.')
      return
    }
    if (file.size > MAX_BYTES) {
      setError('Image exceeds the 5 MB maximum file size.')
      return
    }

    setUploading(true)
    setProgress(25)
    try {
      const form = new FormData()
      form.append('file', file)
      if (publicId) form.append('previousPublicId', publicId)

      setProgress(55)
      const res = await fetch(`/api/org/${encodeURIComponent(orgId)}/events/upload-banner`, {
        method: 'POST',
        body: form,
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json.url) {
        setError(json.error || 'Banner upload failed.')
        toast.error(json.error || 'Banner upload failed.')
        return
      }
      setProgress(100)
      setPublicId(json.publicId || '')
      onChange(json.url, json.publicId)
      toast.success('Event banner uploaded to cloud storage.')
    } catch {
      setError('Network error while uploading image.')
    } finally {
      setUploading(false)
      window.setTimeout(() => setProgress(0), 600)
    }
  }

  async function handleRemove() {
    if (publicId) {
      await fetch(`/api/org/${encodeURIComponent(orgId)}/events/upload-banner`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ publicId }),
      }).catch(() => {})
    }
    setPublicId('')
    onChange('', undefined)
    setError('')
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <label className="font-semibold text-foreground">Event Banner / Cover Image</label>
        <span className="text-[10.5px] text-subtle">16:9 recommended (1600×900px) · JPG, PNG, WebP · Max 5 MB</span>
      </div>

      {value ? (
        <div className="overflow-hidden rounded-xl border border-border bg-tonal/40">
          <div className="relative aspect-[16/9] w-full overflow-hidden">
            <img src={value} alt="Event banner preview" className="h-full w-full object-cover" />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface px-3 py-2">
            <span className="truncate font-mono text-[10.5px] text-muted-foreground">{value}</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={uploading}
                onClick={() => inputRef.current?.click()}
                className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-tonal px-2.5 text-[11px] font-semibold hover:bg-elevated"
              >
                <RefreshCw className="size-3" /> Replace
              </button>
              <button
                type="button"
                disabled={uploading}
                onClick={handleRemove}
                className="inline-flex h-7 items-center gap-1 rounded-md border border-error/30 bg-error/10 px-2.5 text-[11px] font-semibold text-error hover:bg-error/15"
              >
                <Trash2 className="size-3" /> Remove
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragging(false)
            const file = e.dataTransfer.files?.[0]
            if (file) processFile(file)
          }}
          onClick={() => inputRef.current?.click()}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-7 text-center transition-colors ${
            dragging ? 'border-brand bg-lime/15' : 'border-border bg-tonal/30 hover:border-brand/60 hover:bg-tonal/60'
          }`}
        >
          {uploading ? (
            <>
              <Loader2 className="size-6 animate-spin text-brand-ink" />
              <p className="mt-2 font-semibold text-foreground">Uploading banner… {progress}%</p>
              <div className="mt-2 h-1.5 w-40 overflow-hidden rounded-full bg-border">
                <div className="h-full bg-lime transition-all" style={{ width: `${progress}%` }} />
              </div>
            </>
          ) : (
            <>
              <span className="flex size-10 items-center justify-center rounded-xl bg-surface text-brand-ink shadow-xs">
                <ImagePlus className="size-5" />
              </span>
              <p className="mt-2 font-semibold text-foreground">
                Drag and drop an event banner, or <span className="text-brand-ink underline">browse files</span>
              </p>
              <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                <Upload className="size-3" /> Stored securely in cloud storage for the public ticketing page
              </p>
            </>
          )}
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) processFile(file)
          e.target.value = ''
        }}
      />

      {error && (
        <p className="rounded-lg border border-error/30 bg-error/10 px-3 py-2 text-[11px] font-medium text-error">
          {error}
        </p>
      )}
    </div>
  )
}
