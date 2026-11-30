import { redirect } from 'next/navigation'

export default function LegacyUpdatePasswordPage() {
  redirect('/dashboard/account')
}
