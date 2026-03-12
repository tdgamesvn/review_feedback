import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://fifuhkupaqcfjwyouwpa.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZpZnVoa3VwYXFjZmp3eW91d3BhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzEzNDUyMjIsImV4cCI6MjA4NjkyMTIyMn0.tA8a5ElWwsupGZiNEG-1QMgMDJgykP6LNnxuVuZvwBY';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

export const SUPABASE_FUNCTIONS_URL = `${SUPABASE_URL}/functions/v1`;

export async function callEdgeFunction(
    fnName: string,
    body: unknown,
    isFormData = false
) {
    const { data: { session } } = await supabase.auth.getSession();
    const headers: Record<string, string> = {
        Authorization: `Bearer ${session?.access_token ?? SUPABASE_ANON_KEY}`,
    };
    if (!isFormData) {
        headers['Content-Type'] = 'application/json';
    }

    const res = await fetch(`${SUPABASE_FUNCTIONS_URL}/${fnName}`, {
        method: 'POST',
        headers,
        body: isFormData ? (body as FormData) : JSON.stringify(body),
    });

    return res.json();
}
