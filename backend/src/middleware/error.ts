import type { NextFunction, Request, Response } from 'express'

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  const name = err instanceof Error ? err.name : 'UnknownError'
  const message = err instanceof Error ? err.message : 'Internal server error.'

  if (message.includes('CORS')) {
    res.status(403).json({ error: message })
    return
  }

  console.error('[PASS backend error]', { name, message })
  res.status(500).json({ error: 'An unexpected server error occurred.' })
}
