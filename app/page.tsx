import { getSession } from '@/lib/auth'
import { redirect } from 'next/navigation'
import CalendarApp from '@/components/CalendarApp'

export default async function Home() {
  const session = await getSession()
  return <CalendarApp session={session} />
}
