import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/* When the two env vars are missing the app runs as a demo with no sign-in and no saved data. */
export const supabase = url && key ? createClient(url, key) : null
export const backendConfigured = supabase !== null
