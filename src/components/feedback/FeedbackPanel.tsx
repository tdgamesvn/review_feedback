import { useState, useEffect, useCallback } from 'react';
import { MessageSquare, Plus, Send, Paperclip, X, Check, Clock, AlertTriangle, Film, RefreshCw } from 'lucide-react';
import { getComments, createComment } from '../../services/feedback';
import type { ReviewType } from '../../types/feedback';

interface FeedbackPanelProps {
    reviewType: ReviewType;
    reviewItemId?: string;
    frameNumber?: number;
    onClose: () => void;
}

interface Comment {
    id: string;
    content: string;
    frame_number: number | null;
    screenshot_url: string | null;
    sync_status: string;
    sync_error: string | null;
    clickup_comment_id: string | null;
    is_resolved: boolean;
    created_at: string;
    annotation?: {
        id: string;
        annotation_data: unknown;
        frame_number: number | null;
        color: string;
    } | null;
}

const statusConfig: Record<string, { icon: typeof Check; color: string; label: string }> = {
    synced: { icon: Check, color: 'var(--color-success)', label: 'Synced' },
    pending: { icon: Clock, color: 'var(--color-warning)', label: 'Pending' },
    failed: { icon: AlertTriangle, color: 'var(--color-danger)', label: 'Failed' },
    no_task: { icon: AlertTriangle, color: 'var(--color-text-muted)', label: 'No Task' },
};

export default function FeedbackPanel({ reviewType, reviewItemId, frameNumber, onClose }: FeedbackPanelProps) {
    const [comments, setComments] = useState<Comment[]>([]);
    const [newComment, setNewComment] = useState('');
    const [isComposing, setIsComposing] = useState(false);
    const [activeFeedbackId, setActiveFeedbackId] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const loadComments = useCallback(async () => {
        if (!reviewItemId) return;
        setLoading(true);
        try {
            const data = await getComments(reviewItemId);
            setComments(data || []);
        } catch (err) {
            console.error('Failed to load comments:', err);
        } finally {
            setLoading(false);
        }
    }, [reviewItemId]);

    useEffect(() => {
        loadComments();
    }, [loadComments]);

    const handleSubmit = async () => {
        if (!newComment.trim() || !reviewItemId) return;
        setSubmitting(true);
        try {
            await createComment({
                review_item_id: reviewItemId,
                content: newComment.trim(),
                frame_number: reviewType === 'animation' ? frameNumber : undefined,
            });
            setNewComment('');
            setIsComposing(false);
            loadComments();
        } catch (err) {
            console.error('Failed to submit comment:', err);
        } finally {
            setSubmitting(false);
        }
    };

    const formatTime = (iso: string) => {
        const d = new Date(iso);
        return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    };

    return (
        <div className="ss-notes-panel">
            {/* Header */}
            <div className="ss-notes-header">
                <h3>
                    <MessageSquare size={14} />
                    All Notes
                    {comments.length > 0 && (
                        <span className="badge badge-accent" style={{ marginLeft: 4 }}>{comments.length}</span>
                    )}
                </h3>
                <div className="ss-notes-sort">
                    <button className="ss-tool-btn" onClick={loadComments} title="Refresh" style={{ width: 24, height: 24 }}>
                        <RefreshCw size={12} />
                    </button>
                    <button className="ss-tool-btn" onClick={onClose} title="Close" style={{ width: 24, height: 24 }}>
                        <X size={12} />
                    </button>
                </div>
            </div>

            {/* Notes list */}
            <div className="ss-notes-body">
                {loading && comments.length === 0 && (
                    <div className="empty-state" style={{ padding: 'var(--space-xl)' }}>
                        <div className="spinner" />
                        <p style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>
                            Loading notes...
                        </p>
                    </div>
                )}

                {!loading && comments.length === 0 && (
                    <div className="empty-state" style={{ padding: 'var(--space-xl)' }}>
                        <MessageSquare size={32} />
                        <p style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>
                            {reviewItemId
                                ? 'No Comments yet.\nLeave the first one...'
                                : 'Upload a file to start adding notes.'}
                        </p>
                    </div>
                )}

                {comments.map(fb => {
                    const status = statusConfig[fb.sync_status] || statusConfig.pending;
                    const StatusIcon = status.icon;
                    return (
                        <div
                            key={fb.id}
                            className={`ss-note-item ${activeFeedbackId === fb.id ? 'active' : ''} ${fb.is_resolved ? 'resolved' : ''}`}
                            onClick={() => setActiveFeedbackId(fb.id)}
                        >
                            <div className="ss-note-color-bar" style={{ background: fb.annotation?.color || 'var(--color-accent)' }} />

                            <p className="ss-note-text" style={fb.is_resolved ? { textDecoration: 'line-through', opacity: 0.6 } : undefined}>
                                {fb.content}
                            </p>

                            {fb.screenshot_url && (
                                <img
                                    className="ss-note-screenshot"
                                    src={fb.screenshot_url}
                                    alt="Annotation screenshot"
                                />
                            )}

                            <div className="ss-note-meta">
                                <StatusIcon size={10} style={{ color: status.color }} />
                                <span style={{ color: status.color }}>{status.label}</span>

                                {fb.frame_number !== null && (
                                    <span className="ss-note-frame-badge">
                                        <Film size={9} />
                                        {fb.frame_number}
                                    </span>
                                )}

                                <span style={{ marginLeft: 'auto' }}>{formatTime(fb.created_at)}</span>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Compose Area */}
            <div className="ss-notes-compose">
                {reviewType === 'animation' && frameNumber !== undefined && (
                    <div className="ss-notes-compose-frame">
                        <Film size={11} />
                        <span>Frame {frameNumber}</span>
                        <span className="badge badge-accent" style={{ marginLeft: 4, fontSize: '9px', padding: '0 4px' }}>✓ Frame</span>
                    </div>
                )}

                {isComposing ? (
                    <div>
                        <textarea
                            className="ss-notes-input"
                            placeholder="Add frame note, mention with '@'..."
                            value={newComment}
                            onChange={(e) => setNewComment(e.target.value)}
                            autoFocus
                            rows={3}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                                    handleSubmit();
                                }
                            }}
                        />
                        <div className="ss-notes-actions">
                            <button className="btn btn-ghost btn-xs" title="Attach media">
                                <Paperclip size={12} /> Attach
                            </button>
                            <div style={{ flex: 1 }} />
                            <button className="btn btn-ghost btn-xs" onClick={() => setIsComposing(false)}>
                                Cancel
                            </button>
                            <button
                                className="btn btn-primary btn-xs"
                                onClick={handleSubmit}
                                disabled={!newComment.trim() || submitting}
                            >
                                {submitting ? <span className="spinner" style={{ width: 12, height: 12 }} /> : <Send size={12} />}
                                Submit
                            </button>
                        </div>
                    </div>
                ) : (
                    <button
                        className="btn btn-primary btn-sm"
                        style={{ width: '100%' }}
                        onClick={() => setIsComposing(true)}
                        disabled={!reviewItemId}
                    >
                        <Plus size={14} /> Add Note
                    </button>
                )}
            </div>
        </div>
    );
}
