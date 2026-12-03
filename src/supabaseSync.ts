import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://ycjyodvxbzpholsggujb.supabase.co';
const supabaseKey = 'sb_publishable_YQdnuEb4dN5w7DBIemyH1g_aRVZO-p2';

export const supabase = createClient(supabaseUrl, supabaseKey);
