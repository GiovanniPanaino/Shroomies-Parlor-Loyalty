import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY
const fallbackSupabaseUrl = 'https://example.supabase.co'
const fallbackSupabaseAnonKey = 'missing-anon-key'

function isUsableSupabaseConfig(url, anonKey) {
  if (!url || !anonKey) return false
  if (url.includes('your-project') || url.includes('example.supabase.co')) return false
  if (anonKey.includes('your-supabase') || anonKey.includes('missing-anon-key')) return false

  try {
    const parsedUrl = new URL(url)
    return parsedUrl.protocol === 'https:' && parsedUrl.hostname.endsWith('.supabase.co')
  } catch {
    return false
  }
}

export const isSupabaseConfigured = isUsableSupabaseConfig(supabaseUrl, supabaseAnonKey)
export const isDemoMode = !isSupabaseConfigured

if (!isSupabaseConfigured) {
  console.warn('Demo mode active. Supabase environment variables are missing, placeholder, or invalid.')
}

export const supabase = createClient(
  supabaseUrl || fallbackSupabaseUrl,
  supabaseAnonKey || fallbackSupabaseAnonKey,
)
