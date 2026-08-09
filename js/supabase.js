// js/supabase.js

// 1. Enter your Supabase Project Details
const SUPABASE_URL = 'https://nywtbydmezdsammndpbi.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_WHfyibqkqwz3SQSmP3FHGg_L3tb_lfP';

// 2. Initialize client safely on the global window object
window.supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// 3. Create a fallback reference for convenience
var supabase = window.supabaseClient;