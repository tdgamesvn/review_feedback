// ClickUp API types
export interface ClickUpSpace {
    id: string;
    name: string;
    color: string;
    avatar: string | null;
}

export interface ClickUpFolder {
    id: string;
    name: string;
    space: { id: string };
}

export interface ClickUpList {
    id: string;
    name: string;
    folder: { id: string };
    task_count: number;
}

export interface ClickUpTask {
    id: string;
    name: string;
    status: {
        status: string;
        color: string;
    };
    assignees: Array<{ id: number; username: string; profilePicture: string }>;
    date_created: string;
    date_updated: string;
    description: string;
    custom_fields: Array<{
        id: string;
        name: string;
        value: unknown;
    }>;
}

export interface ClickUpComment {
    id: string;
    comment_text: string;
    user: {
        id: number;
        username: string;
        profilePicture: string;
    };
    date: string;
}

// ClickUp tree navigation
export interface ClickUpTreeNode {
    type: 'space' | 'folder' | 'list' | 'task';
    id: string;
    name: string;
    children?: ClickUpTreeNode[];
    isExpanded?: boolean;
    isLoading?: boolean;
    data?: ClickUpSpace | ClickUpFolder | ClickUpList | ClickUpTask;
}
