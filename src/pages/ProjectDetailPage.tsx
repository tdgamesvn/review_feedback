import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Film, Image, Plus, Trash2, FileText, Clock, Eye } from 'lucide-react';
import { getReviewItems } from '../services/feedback';
import { supabase } from '../config/supabase';

export default function ProjectDetailPage() {
    const { projectId } = useParams<{ projectId: string }>();
    const navigate = useNavigate();
    const [project, setProject] = useState<any>(null);
    const [items, setItems] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    const load = async () => {
        if (!projectId) return;
        try {
            setLoading(true);
            // Get project info
            const { data: proj } = await supabase
                .from('fb_projects')
                .select('*, client:fb_clients(id, name)')
                .eq('id', projectId)
                .single();
            setProject(proj);

            // Get review items
            const data = await getReviewItems(projectId);
            setItems(data || []);
        } catch (err) {
            console.error('Failed to load project', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { load(); }, [projectId]);

    const handleDeleteItem = async (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        if (!confirm('Xóa review item này?')) return;
        try {
            await supabase.from('fb_review_items').delete().eq('id', id);
            load();
        } catch (err) {
            console.error('Failed to delete item', err);
        }
    };

    const handleOpenItem = (item: any) => {
        if (item.review_type === 'animation') {
            navigate(`/anim-review/${item.id}`);
        } else {
            navigate(`/art-review/${item.id}`);
        }
    };

    const statusColors: Record<string, string> = {
        pending: '#d4a843',
        in_review: 'var(--color-accent)',
        approved: 'var(--color-success)',
        needs_revision: '#ef4444',
    };

    const statusLabels: Record<string, string> = {
        pending: 'Chờ review',
        in_review: 'Đang review',
        approved: 'Đã duyệt',
        needs_revision: 'Cần chỉnh sửa',
    };

    const mediaIcons: Record<string, typeof Film> = {
        spine: Film,
        animation: Film,
        psd: Image,
        art: Image,
        image: Image,
        video: Film,
    };

    if (loading) {
        return (
            <div className="app-viewer" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <div className="spinner" style={{ width: 32, height: 32 }} />
            </div>
        );
    }

    if (!project) {
        return (
            <div className="app-viewer" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 'var(--space-md)' }}>
                <p>Project không tồn tại</p>
                <button className="btn btn-ghost" onClick={() => navigate('/clients')}>← Quay lại</button>
            </div>
        );
    }

    return (
        <div className="app-viewer" style={{ padding: 'var(--space-2xl)', overflowY: 'auto' }}>
            <div style={{ maxWidth: 1100, margin: '0 auto' }}>
                {/* Breadcrumb */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)', marginBottom: 'var(--space-md)', fontSize: 'var(--text-sm)' }}>
                    <button className="btn btn-ghost" style={{ padding: '2px 8px', minWidth: 'auto' }}
                        onClick={() => navigate('/clients')}>Clients</button>
                    <span style={{ color: 'var(--color-text-muted)' }}>/</span>
                    {project.client && (
                        <>
                            <button className="btn btn-ghost" style={{ padding: '2px 8px', minWidth: 'auto' }}
                                onClick={() => navigate(`/clients/${project.client.id}`)}>{project.client.name}</button>
                            <span style={{ color: 'var(--color-text-muted)' }}>/</span>
                        </>
                    )}
                    <span style={{ color: 'var(--color-accent)', fontWeight: 600 }}>{project.name}</span>
                </div>

                {/* Project Header */}
                <div className="card" style={{ marginBottom: 'var(--space-xl)', padding: 'var(--space-lg)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                        <h2 style={{ marginBottom: 'var(--space-xs)' }}>{project.name}</h2>
                        {project.description && <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)' }}>{project.description}</p>}
                    </div>
                    <div style={{
                        padding: '4px 12px', borderRadius: 'var(--radius-sm)',
                        fontSize: 'var(--text-xs)', fontWeight: 600,
                        color: statusColors[project.status] || 'var(--color-text-muted)',
                        background: 'rgba(255,255,255,0.04)',
                        border: `1px solid ${statusColors[project.status] || 'var(--color-border)'}`,
                        textTransform: 'capitalize'
                    }}>
                        {project.status}
                    </div>
                </div>

                {/* Review Items */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-md)' }}>
                    <h3 style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)' }}>
                        <FileText size={18} color="var(--color-accent)" />
                        Review Items ({items.length})
                    </h3>
                    <div style={{ display: 'flex', gap: 'var(--space-sm)' }}>
                        <button className="btn btn-primary" onClick={() => navigate('/anim-review')} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <Film size={14} /> Anim Review
                        </button>
                        <button className="btn btn-primary" onClick={() => navigate('/art-review')} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <Image size={14} /> Art Review
                        </button>
                    </div>
                </div>

                {/* Empty state */}
                {items.length === 0 && (
                    <div className="card" style={{ textAlign: 'center', padding: 'var(--space-2xl)' }}>
                        <FileText size={48} color="var(--color-text-muted)" style={{ opacity: 0.3, marginBottom: 'var(--space-md)' }} />
                        <h4 style={{ color: 'var(--color-text-muted)', marginBottom: 'var(--space-sm)' }}>Chưa có review items</h4>
                        <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)' }}>
                            Bắt đầu review bằng cách chọn Animation Review hoặc Art Review.
                        </p>
                    </div>
                )}

                {/* Items list */}
                {items.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
                        {items.map(item => {
                            const Icon = mediaIcons[item.review_type || item.media_type] || FileText;
                            const commentCount = item.comments?.[0]?.count ?? 0;
                            const statusLabel = statusLabels[item.status] || item.status;
                            const statusColor = statusColors[item.status] || 'var(--color-text-muted)';
                            return (
                                <div
                                    key={item.id}
                                    className="card card-interactive"
                                    onClick={() => handleOpenItem(item)}
                                    style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-md)', padding: 'var(--space-md) var(--space-lg)', cursor: 'pointer' }}
                                >
                                    <div style={{
                                        width: 40, height: 40,
                                        background: 'rgba(78,205,196,0.1)',
                                        borderRadius: 'var(--radius-md)',
                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        flexShrink: 0
                                    }}>
                                        <Icon size={18} color="var(--color-accent)" />
                                    </div>
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <div style={{ fontWeight: 600, marginBottom: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.name}</div>
                                        <div style={{ display: 'flex', gap: 'var(--space-md)', fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
                                            <span>{item.review_type === 'animation' ? 'Animation' : 'Art'}</span>
                                            {item.spine_version && <span>Spine {item.spine_version}</span>}
                                            <span><Clock size={10} style={{ verticalAlign: 'middle', marginRight: 2 }} />{new Date(item.created_at).toLocaleDateString('vi-VN')}</span>
                                        </div>
                                    </div>
                                    {commentCount > 0 && (
                                        <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
                                            💬 {commentCount}
                                        </span>
                                    )}
                                    <span style={{
                                        padding: '2px 10px', borderRadius: 'var(--radius-sm)',
                                        fontSize: 10, fontWeight: 600, color: statusColor,
                                        border: `1px solid ${statusColor}`, textTransform: 'capitalize'
                                    }}>
                                        {statusLabel}
                                    </span>
                                    <button className="btn btn-ghost" onClick={(e) => handleDeleteItem(item.id, e)}
                                        style={{ padding: 4, minWidth: 'auto', color: 'var(--color-text-muted)' }}>
                                        <Trash2 size={14} />
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
}
