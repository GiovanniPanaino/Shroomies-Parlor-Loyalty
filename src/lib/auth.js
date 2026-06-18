import { getProfile } from './dataService'

export async function getCurrentProfile() {
  const profile = await getProfile()
  return {
    session: profile ? { user: profile } : null,
    profile,
    error: null,
  }
}

export function roleHome(role) {
  if (role === 'owner') return '/owner'
  if (role === 'client') return '/card'
  return '/login'
}
