import { GoTrueClient } from '@supabase/auth-js';
import { configService } from './config';

let client: GoTrueClient | null = null;

export function getSupabaseAuthClient(): GoTrueClient {
  if (client) return client;

  const supabaseUrl = configService.getSupabaseUrl();
  const supabaseAnonKey = configService.getSupabaseAnonKey();

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error(
      'Missing Supabase environment variables. Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your .env file.'
    );
  }

  const baseUrl = new URL(supabaseUrl);
  const authUrl = new URL('auth/v1', baseUrl);
  const storageKey = `sb-${baseUrl.hostname.split('.')[0]}-auth-token`;

  client = new GoTrueClient({
    url: authUrl.href,
    headers: {
      Authorization: `Bearer ${supabaseAnonKey}`,
      apikey: supabaseAnonKey,
    },
    storageKey,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
  });

  return client;
}
