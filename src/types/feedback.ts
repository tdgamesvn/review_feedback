// Feedback & annotation types

export type ReviewType = 'art' | 'animation';
export type FeedbackStatus = 'pending' | 'synced' | 'failed';

export interface ReviewSession {
    id: string;
    clickup_task_id: string;
    task_name: string;
    review_type: ReviewType;
    file_path: string | null;
    file_name: string | null;
    spine_version: string | null;
    created_by: string;
    created_at: string;
}

export interface Feedback {
    id: string;
    session_id: string;
    clickup_comment_id: string | null;
    comment_text: string;
    annotation_data: AnnotationData | null;
    annotation_screenshot: string | null;
    frame_number: number | null;
    layer_state: Record<string, boolean> | null;
    status: FeedbackStatus;
    created_by: string;
    created_at: string;
    attachments?: FeedbackAttachment[];
}

export interface FeedbackAttachment {
    id: string;
    feedback_id: string;
    file_url: string;
    file_type: 'image' | 'video' | 'gif';
    file_name: string;
    created_at: string;
}

// Annotation types for Konva
export type AnnotationToolType = 'select' | 'pen' | 'rectangle' | 'circle' | 'arrow' | 'text' | 'pin';

export interface AnnotationShape {
    id: string;
    type: 'freehand' | 'rectangle' | 'circle' | 'arrow' | 'text' | 'pin';
    points?: number[];      // For freehand/arrow
    x: number;
    y: number;
    width?: number;
    height?: number;
    radius?: number;
    text?: string;
    pinNumber?: number;
    stroke: string;
    strokeWidth: number;
    fill?: string;
    fontSize?: number;
}

export interface AnnotationData {
    shapes: AnnotationShape[];
    viewportState: {
        x: number;
        y: number;
        scale: number;
    };
}

// PSD Layer types
export interface PSDLayerInfo {
    id: string;
    name: string;
    type: 'layer' | 'group';
    visible: boolean;
    opacity: number;
    children?: PSDLayerInfo[];
    compositeOrder: number;
}

// Client & Project types
export interface FBClient {
    id: string;
    name: string;
    logo_url: string | null;
    contact_email: string | null;
    contact_phone: string | null;
    notes: string | null;
    created_by: string | null;
    created_at: string;
    updated_at: string;
    project_count?: number;
}

export interface FBProject {
    id: string;
    client_id: string | null;
    name: string;
    description: string | null;
    status: 'active' | 'archived' | 'completed';
    created_by: string | null;
    created_at: string;
    updated_at: string;
    client?: FBClient;
    item_count?: number;
}

export interface FBReviewItem {
    id: string;
    project_id: string | null;
    name: string;
    media_type: string;
    media_url: string;
    review_type: string | null;
    spine_version: string | null;
    status: string;
    uploaded_by: string | null;
    created_at: string;
    updated_at: string;
    comments?: { count: number }[];
}
