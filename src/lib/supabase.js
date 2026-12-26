import { createClient } from '@supabase/supabase-js'

import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from './supabase-public.js'
export { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY }

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
})

export function readableError(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return fallback
  const message = error.message || String(error)

  if (error.code === '23505') return 'An item or platform with that name already exists.'
  if (error.code === '23514') return 'The database rejected a value that would break an inventory or money safety rule.'

  const friendlyMessages = {
    'Invalid login credentials': 'The email or password is incorrect.',
    'Email not confirmed': 'Please confirm your email before signing in.',
    'User already registered': 'An account already exists for this email.',
  }

  return friendlyMessages[message] || message || fallback
}
