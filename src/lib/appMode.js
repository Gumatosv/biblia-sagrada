// Public static builds intentionally have no backend or account collection.
export const PUBLIC_READING_ONLY = process.env.REACT_APP_PUBLIC_READING_ONLY === 'true';
export const USE_SUPABASE = process.env.REACT_APP_BACKEND === 'supabase';
