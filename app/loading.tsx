export default function Loading() {
  return (
    <div className="mx-auto flex w-full max-w-[1480px] flex-col gap-5 px-4 py-8 md:px-6 xl:px-8">
      <div className="h-16 w-72 animate-pulse rounded-xl bg-tonal" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-28 animate-pulse rounded-2xl border border-border bg-surface" />
        ))}
      </div>
      <div className="h-96 animate-pulse rounded-2xl border border-border bg-surface" />
    </div>
  )
}
