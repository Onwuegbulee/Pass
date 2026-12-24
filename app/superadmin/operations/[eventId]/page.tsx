import { redirect } from 'next/navigation'

export default async function SuperAdminOperationWorkspaceRedirect({
  params,
}: {
  params: Promise<{ eventId: string }>
}) {
  const { eventId } = await params
  redirect(`/workspace/${encodeURIComponent(eventId)}`)
}
