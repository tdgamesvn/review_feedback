import { callEdgeFunction } from '../config/supabase';
import type {
    ClickUpSpace,
    ClickUpFolder,
    ClickUpList,
    ClickUpTask,
} from '../types/clickup';

// ClickUp API service - proxied through Edge Function
async function clickupFetch(endpoint: string, method = 'GET', data?: unknown) {
    return callEdgeFunction('clickup-proxy', { endpoint, method, data });
}

// Get all spaces in a team
export async function getSpaces(teamId: string): Promise<ClickUpSpace[]> {
    const res = await clickupFetch(`/team/${teamId}/space?archived=false`);
    return res.spaces || [];
}

// Get folders in a space
export async function getFolders(spaceId: string): Promise<ClickUpFolder[]> {
    const res = await clickupFetch(`/space/${spaceId}/folder?archived=false`);
    return res.folders || [];
}

// Get lists in a folder
export async function getLists(folderId: string): Promise<ClickUpList[]> {
    const res = await clickupFetch(`/folder/${folderId}/list?archived=false`);
    return res.lists || [];
}

// Get listsless lists (lists directly in a space)
export async function getFolderlessLists(spaceId: string): Promise<ClickUpList[]> {
    const res = await clickupFetch(`/space/${spaceId}/list?archived=false`);
    return res.lists || [];
}

// Get tasks in a list
export async function getTasks(listId: string): Promise<ClickUpTask[]> {
    const res = await clickupFetch(`/list/${listId}/task?archived=false&subtasks=true`);
    return res.tasks || [];
}

// Get a single task
export async function getTask(taskId: string): Promise<ClickUpTask> {
    return clickupFetch(`/task/${taskId}`);
}

// Post a comment to a task
export async function postComment(taskId: string, commentText: string) {
    return clickupFetch(`/task/${taskId}/comment`, 'POST', {
        comment_text: commentText,
        notify_all: false,
    });
}

// Get the authorized teams
export async function getTeams() {
    return clickupFetch('/team');
}
