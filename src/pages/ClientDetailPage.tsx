import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, FolderOpen, Plus, Trash2, X, Check, Mail, Phone, FileText, Edit2 } from 'lucide-react';
import { getClient, getProjects, createProject, deleteProject, updateClient } from '../services/feedback';

interface ProjectRow {
    id: string;
    name: string;
    description: string | null;
    status: string;
    created_at: string;
    items: { count: number }[];
}

export default function ClientDetailPage() {
    const { clientId } = useParams<{ clientId: string }>();
    const navigate = useNavigate();
    const [client, setClient] = useState<any>(null);
    const [projects, setProjects] = useState<ProjectRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [formData, setFormData] = useState({ name: '', description: '' });
    const [saving, setSaving] = useState(false);
    const [editingClient, setEditingClient] = useState(false);
    const [editData, setEditData] = useState({ name: '', contact_email: '', contact_phone: '', notes: '' });

    const load = async () => {
        if (!clientId) return;
        try {
            setLoading(true);
            const [c, p] = await Promise.all([
                getClient(clientId),
                getProjects(clientId)
            ]);
            setClient(c);
            setProjects(p as ProjectRow[]);
        } catch (err) {
            console.error('Failed to load client', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { load(); }, [clientId]);

    const handleCreateProject = async () => {
        if (!formData.name.trim() || !clientId) return;
        setSaving(true);
        try {
            await createProject({
                client_id: clientId,
                name: formData.name.trim(),
                description: formData.description.trim() || undefined,
            });
            setShowForm(false);
            setFormData({ name: '', description: '' });
            load();
        } catch (err) {
            console.error('Failed to create project', err);
        } finally {
            setSaving(false);
        }
    };

    const handleDeleteProject = async (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        if (!confirm('Xóa project này? Tất cả review items sẽ bị mất.')) return;
        try {
            await deleteProject(id);
            load();
        } catch (err) {
            console.error('Failed to delete project', err);
        }
    };

    const handleEditClient = () => {
        setEditData({
            name: client.name || '',
            contact_email: client.contact_email || '',
            contact_phone: client.contact_phone || '',
            notes: client.notes || '',
        });
        setEditingClient(true);
    };

    const handleSaveClient = async () => {
        if (!clientId || !editData.name.trim()) return;
        try {
            await updateClient(clientId, {
                name: editData.name.trim(),
                contact_email: editData.contact_email.trim() || undefined,
                contact_phone: editData.contact_phone.trim() || undefined,
                notes: editData.notes.trim() || undefined,
            });
            setEditingClient(false);
            load();
        } catch (err) {
            console.error('Failed to update client', err);
        }
    };

    const statusColors: Record<string, string> = {
        active: 'var(--color-success)',
        completed: 'var(--color-accent)',
        archived: 'var(--color-text-muted)',
    };

    if (loading) {
        return (
            <div className="app-viewer" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <div className="spinner" style={{ width: 32, height: 32 }} />
            </div>
        );
    }

    if (!client) {
        return (
            <div className="app-viewer" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 'var(--space-md)' }}>
                <p>Client không tồn tại</p>
                <button className="btn btn-ghost" onClick={() => navigate('/clients')}>← Quay lại</button>
            </div>
        );
    }

    return (
        <div className="app-viewer" style={{ padding: 'var(--space-2xl)', overflowY: 'auto' }}>
            <div style={{ maxWidth: 1100, margin: '0 auto' }}>
                {/* Back + Client Header */}
                <button className="btn btn-ghost" onClick={() => navigate('/clients')} style={{ marginBottom: 'var(--space-md)', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <ArrowLeft size={16} /> Clients
                </button>

                {/* Client info card */}
                <div className="card" style={{ marginBottom: 'var(--space-xl)', padding: 'var(--space-lg)', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    {editingClient ? (
                        <div style={{ flex: 1 }}>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-md)', marginBottom: 'var(--space-md)' }}>
                                <input className="input" placeholder="Tên client" value={editData.name} autoFocus
                                    onChange={e => setEditData(p => ({ ...p, name: e.target.value }))} />
                                <input className="input" placeholder="Email" value={editData.contact_email}
                                    onChange={e => setEditData(p => ({ ...p, contact_email: e.target.value }))} />
                                <input className="input" placeholder="Số điện thoại" value={editData.contact_phone}
                                    onChange={e => setEditData(p => ({ ...p, contact_phone: e.target.value }))} />
                                <input className="input" placeholder="Ghi chú" value={editData.notes}
                                    onChange={e => setEditData(p => ({ ...p, notes: e.target.value }))} />
                            </div>
                            <div style={{ display: 'flex', gap: 'var(--space-sm)' }}>
                                <button className="btn btn-primary" onClick={handleSaveClient}><Check size={14} /> Lưu</button>
                                <button className="btn btn-ghost" onClick={() => setEditingClient(false)}><X size={14} /> Hủy</button>
                            </div>
                        </div>
                    ) : (
                        <>
                            <div>
                                <h2 style={{ marginBottom: 'var(--space-xs)' }}>{client.name}</h2>
                                <div style={{ display: 'flex', gap: 'var(--space-lg)', fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>
                                    {client.contact_email && <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><Mail size={13} /> {client.contact_email}</span>}
                                    {client.contact_phone && <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><Phone size={13} /> {client.contact_phone}</span>}
                                </div>
                                {client.notes && <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-xs)', marginTop: 'var(--space-xs)' }}>{client.notes}</p>}
                            </div>
                            <button className="btn btn-ghost" onClick={handleEditClient}><Edit2 size={14} /> Sửa</button>
                        </>
                    )}
                </div>

                {/* Projects section */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-md)' }}>
                    <h3 style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)' }}>
                        <FolderOpen size={18} color="var(--color-accent)" />
                        Dự án ({projects.length})
                    </h3>
                    <button className="btn btn-primary" onClick={() => setShowForm(true)} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Plus size={16} /> Tạo dự án
                    </button>
                </div>

                {/* Create project form */}
                {showForm && (
                    <div className="card" style={{ marginBottom: 'var(--space-lg)', border: '1px solid var(--color-accent)', padding: 'var(--space-lg)' }}>
                        <h4 style={{ marginBottom: 'var(--space-md)' }}>Dự án mới</h4>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-md)' }}>
                            <div>
                                <label style={{ display: 'block', fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', marginBottom: 4 }}>Tên dự án *</label>
                                <input className="input" placeholder="VD: Character Animations" value={formData.name}
                                    onChange={e => setFormData(p => ({ ...p, name: e.target.value }))}
                                    onKeyDown={e => e.key === 'Enter' && handleCreateProject()}
                                    autoFocus />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', marginBottom: 4 }}>Mô tả</label>
                                <input className="input" placeholder="Mô tả ngắn về dự án" value={formData.description}
                                    onChange={e => setFormData(p => ({ ...p, description: e.target.value }))} />
                            </div>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-sm)', marginTop: 'var(--space-md)' }}>
                            <button className="btn btn-ghost" onClick={() => setShowForm(false)}><X size={14} /> Hủy</button>
                            <button className="btn btn-primary" onClick={handleCreateProject} disabled={saving || !formData.name.trim()}>
                                <Check size={14} /> {saving ? 'Đang tạo...' : 'Tạo dự án'}
                            </button>
                        </div>
                    </div>
                )}

                {/* Empty state */}
                {projects.length === 0 && !showForm && (
                    <div className="card" style={{ textAlign: 'center', padding: 'var(--space-2xl)' }}>
                        <FolderOpen size={48} color="var(--color-text-muted)" style={{ opacity: 0.3, marginBottom: 'var(--space-md)' }} />
                        <h4 style={{ color: 'var(--color-text-muted)', marginBottom: 'var(--space-sm)' }}>Chưa có dự án nào</h4>
                        <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)' }}>Tạo dự án đầu tiên cho client này.</p>
                    </div>
                )}

                {/* Projects grid */}
                {projects.length > 0 && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 'var(--space-md)' }}>
                        {projects.map(proj => {
                            const itemCount = proj.items?.[0]?.count ?? 0;
                            return (
                                <div
                                    key={proj.id}
                                    className="card card-interactive"
                                    onClick={() => navigate(`/projects/${proj.id}`)}
                                    style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)', cursor: 'pointer' }}
                                >
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                        <div style={{
                                            padding: '3px 10px', borderRadius: 'var(--radius-sm)',
                                            fontSize: 'var(--text-xs)', fontWeight: 600,
                                            color: statusColors[proj.status] || 'var(--color-text-muted)',
                                            background: 'rgba(255,255,255,0.04)',
                                            border: `1px solid ${statusColors[proj.status] || 'var(--color-border)'}`,
                                            textTransform: 'capitalize'
                                        }}>
                                            {proj.status}
                                        </div>
                                        <button className="btn btn-ghost" onClick={(e) => handleDeleteProject(proj.id, e)}
                                            style={{ padding: 4, minWidth: 'auto', color: 'var(--color-text-muted)' }} title="Xóa project">
                                            <Trash2 size={14} />
                                        </button>
                                    </div>
                                    <h4>{proj.name}</h4>
                                    {proj.description && (
                                        <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', lineHeight: 1.5 }}>{proj.description}</p>
                                    )}
                                    <div style={{
                                        display: 'flex', alignItems: 'center', gap: 6,
                                        fontSize: 'var(--text-xs)', color: 'var(--color-accent)',
                                        marginTop: 'auto', paddingTop: 'var(--space-sm)',
                                        borderTop: '1px solid var(--color-border)'
                                    }}>
                                        <FileText size={13} />
                                        {itemCount} review items
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
}
