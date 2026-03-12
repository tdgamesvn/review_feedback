import { supabase, callEdgeFunction } from '../config/supabase';

// Review Items (linked to fb_review_items table)
export async function getReviewItems(projectId?: string) {
    let query = supabase
        .from('fb_review_items')
        .select(`
      *,
      project:fb_projects!fb_review_items_project_id_fkey(id, name),
      comments:fb_comments(count)
    `)
        .order('created_at', { ascending: false });

    if (projectId) {
        query = query.eq('project_id', projectId);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data;
}

export async function getReviewItem(id: string) {
    const { data, error } = await supabase
        .from('fb_review_items')
        .select('*')
        .eq('id', id)
        .single();

    if (error) throw error;
    return data;
}

export async function createReviewItem(item: {
    project_id?: string;
    name: string;
    media_type: string;
    media_url: string;
    clickup_task_id?: string;
    clickup_space_id?: string;
    clickup_list_id?: string;
    review_type?: string;
    spine_version?: string;
    width?: number;
    height?: number;
    file_size?: number;
}) {
    const { data: { user } } = await supabase.auth.getUser();
    const { data, error } = await supabase
        .from('fb_review_items')
        .insert({
            ...item,
            uploaded_by: user?.id,
        })
        .select()
        .single();

    if (error) throw error;
    return data;
}

// Comments (linked to fb_comments table)
export async function getComments(reviewItemId: string) {
    const { data, error } = await supabase
        .from('fb_comments')
        .select(`
      *,
      annotation:fb_annotations(id, annotation_data, frame_number, color)
    `)
        .eq('review_item_id', reviewItemId)
        .order('created_at', { ascending: true });

    if (error) throw error;
    return data;
}

export async function createComment(comment: {
    review_item_id: string;
    annotation_id?: string;
    content: string;
    frame_number?: number;
    screenshot_url?: string;
    attachments?: unknown[];
}) {
    const { data: { user } } = await supabase.auth.getUser();
    const { data, error } = await supabase
        .from('fb_comments')
        .insert({
            ...comment,
            author_id: user?.id,
            sync_status: 'pending',
        })
        .select()
        .single();

    if (error) throw error;

    // Trigger ClickUp sync in background
    if (data) {
        callEdgeFunction('process-feedback', {
            action: 'sync_comment',
            comment_id: data.id,
        }).catch(console.error);
    }

    return data;
}

export async function resolveComment(commentId: string) {
    const { data: { user } } = await supabase.auth.getUser();
    const { data, error } = await supabase
        .from('fb_comments')
        .update({
            is_resolved: true,
            resolved_by: user?.id,
            updated_at: new Date().toISOString(),
        })
        .eq('id', commentId)
        .select()
        .single();

    if (error) throw error;
    return data;
}

// Annotations (linked to fb_annotations table)
export async function createAnnotation(annotation: {
    review_item_id: string;
    frame_number?: number;
    annotation_data: unknown;
    color?: string;
}) {
    const { data: { user } } = await supabase.auth.getUser();
    const { data, error } = await supabase
        .from('fb_annotations')
        .insert({
            ...annotation,
            author_id: user?.id,
        })
        .select()
        .single();

    if (error) throw error;
    return data;
}

// Projects
export async function getProjects(clientId?: string) {
    let query = supabase
        .from('fb_projects')
        .select(`
      *,
      client:fb_clients(id, name),
      items:fb_review_items(count)
    `)
        .order('created_at', { ascending: false });

    if (clientId) {
        query = query.eq('client_id', clientId);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data;
}

export async function createProject(project: {
    client_id: string;
    name: string;
    description?: string;
}) {
    const { data: { user } } = await supabase.auth.getUser();
    const { data, error } = await supabase
        .from('fb_projects')
        .insert({ ...project, owner_id: user?.id })
        .select()
        .single();
    if (error) throw error;
    return data;
}

export async function updateProject(id: string, updates: { name?: string; description?: string; status?: string }) {
    const { data, error } = await supabase
        .from('fb_projects')
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single();
    if (error) throw error;
    return data;
}

export async function deleteProject(id: string) {
    const { error } = await supabase.from('fb_projects').delete().eq('id', id);
    if (error) throw error;
}

// Clients
export async function getClients() {
    const { data, error } = await supabase
        .from('fb_clients')
        .select(`
      *,
      projects:fb_projects(count)
    `)
        .order('created_at', { ascending: false });
    if (error) throw error;
    return data;
}

export async function getClient(id: string) {
    const { data, error } = await supabase
        .from('fb_clients')
        .select('*')
        .eq('id', id)
        .single();
    if (error) throw error;
    return data;
}

export async function createClient(client: {
    name: string;
    contact_email?: string;
    contact_phone?: string;
    notes?: string;
}) {
    const { data: { user } } = await supabase.auth.getUser();
    const { data, error } = await supabase
        .from('fb_clients')
        .insert({ ...client, created_by: user?.id })
        .select()
        .single();
    if (error) throw error;
    return data;
}

export async function updateClient(id: string, updates: { name?: string; contact_email?: string; contact_phone?: string; notes?: string }) {
    const { data, error } = await supabase
        .from('fb_clients')
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single();
    if (error) throw error;
    return data;
}

export async function deleteClient(id: string) {
    const { error } = await supabase.from('fb_clients').delete().eq('id', id);
    if (error) throw error;
}

// ClickUp Token Management
export async function getClickUpToken() {
    const { data, error } = await supabase
        .from('fb_clickup_tokens')
        .select('api_token, team_id')
        .single();

    return { data, error };
}

export async function saveClickUpToken(apiToken: string, teamId?: string) {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');

    const { data, error } = await supabase
        .from('fb_clickup_tokens')
        .upsert({
            user_id: user.id,
            api_token: apiToken,
            team_id: teamId,
            updated_at: new Date().toISOString(),
        })
        .select()
        .single();

    if (error) throw error;
    return data;
}
