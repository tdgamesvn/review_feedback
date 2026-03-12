import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, Plus, Mail, Phone, FolderOpen, Trash2, Edit2, X, Check } from 'lucide-react';
import { getClients, createClient, deleteClient } from '../services/feedback';

interface ClientRow {
    id: string;
    name: string;
    contact_email: string | null;
    contact_phone: string | null;
    notes: string | null;
    created_at: string;
    projects: { count: number }[];
}

export default function ClientsPage() {
    const navigate = useNavigate();
    const [clients, setClients] = useState<ClientRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [formData, setFormData] = useState({ name: '', contact_email: '', contact_phone: '', notes: '' });
    const [saving, setSaving] = useState(false);

    const loadClients = async () => {
        try {
            setLoading(true);
            const data = await getClients();
            setClients(data as ClientRow[]);
        } catch (err) {
            console.error('Failed to load clients', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { loadClients(); }, []);

    const handleCreate = async () => {
        if (!formData.name.trim()) return;
        setSaving(true);
        try {
            await createClient({
                name: formData.name.trim(),
                contact_email: formData.contact_email.trim() || undefined,
                contact_phone: formData.contact_phone.trim() || undefined,
                notes: formData.notes.trim() || undefined,
            });
            setShowForm(false);
            setFormData({ name: '', contact_email: '', contact_phone: '', notes: '' });
            loadClients();
        } catch (err) {
            console.error('Failed to create client', err);
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        if (!confirm('Xóa client này? Tất cả projects bên trong sẽ bị mất liên kết.')) return;
        try {
            await deleteClient(id);
            loadClients();
        } catch (err) {
            console.error('Failed to delete client', err);
        }
    };

    return (
        <div className="app-viewer" style={{ padding: 'var(--space-2xl)', overflowY: 'auto' }}>
            <div style={{ maxWidth: 1100, margin: '0 auto' }}>
                {/* Header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-xl)' }}>
                    <div>
                        <h1 style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)', marginBottom: 'var(--space-xs)' }}>
                            <Users size={28} color="var(--color-accent)" />
                            Clients
                        </h1>
                        <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)' }}>
                            Quản lý khách hàng và dự án review
                        </p>
                    </div>
                    <button className="btn btn-primary" onClick={() => setShowForm(true)} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Plus size={16} /> Thêm Client
                    </button>
                </div>

                {/* Create form modal */}
                {showForm && (
                    <div className="card" style={{ marginBottom: 'var(--space-lg)', border: '1px solid var(--color-accent)', padding: 'var(--space-lg)' }}>
                        <h3 style={{ marginBottom: 'var(--space-md)' }}>Tạo Client mới</h3>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-md)' }}>
                            <div>
                                <label style={{ display: 'block', fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', marginBottom: 4 }}>Tên client *</label>
                                <input className="input" placeholder="Tên công ty / khách hàng" value={formData.name}
                                    onChange={e => setFormData(p => ({ ...p, name: e.target.value }))}
                                    onKeyDown={e => e.key === 'Enter' && handleCreate()}
                                    autoFocus
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', marginBottom: 4 }}>Email liên hệ</label>
                                <input className="input" placeholder="email@company.com" value={formData.contact_email}
                                    onChange={e => setFormData(p => ({ ...p, contact_email: e.target.value }))} />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', marginBottom: 4 }}>Số điện thoại</label>
                                <input className="input" placeholder="0123 456 789" value={formData.contact_phone}
                                    onChange={e => setFormData(p => ({ ...p, contact_phone: e.target.value }))} />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', marginBottom: 4 }}>Ghi chú</label>
                                <input className="input" placeholder="Ghi chú thêm..." value={formData.notes}
                                    onChange={e => setFormData(p => ({ ...p, notes: e.target.value }))} />
                            </div>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-sm)', marginTop: 'var(--space-md)' }}>
                            <button className="btn btn-ghost" onClick={() => setShowForm(false)}><X size={14} /> Hủy</button>
                            <button className="btn btn-primary" onClick={handleCreate} disabled={saving || !formData.name.trim()}>
                                <Check size={14} /> {saving ? 'Đang tạo...' : 'Tạo Client'}
                            </button>
                        </div>
                    </div>
                )}

                {/* Loading */}
                {loading && (
                    <div style={{ textAlign: 'center', padding: 'var(--space-2xl)', color: 'var(--color-text-muted)' }}>
                        <div className="spinner" style={{ width: 32, height: 32, margin: '0 auto var(--space-md)' }} />
                        Đang tải danh sách clients...
                    </div>
                )}

                {/* Empty state */}
                {!loading && clients.length === 0 && !showForm && (
                    <div className="card" style={{ textAlign: 'center', padding: 'var(--space-2xl)' }}>
                        <Users size={48} color="var(--color-text-muted)" style={{ opacity: 0.3, marginBottom: 'var(--space-md)' }} />
                        <h3 style={{ color: 'var(--color-text-muted)', marginBottom: 'var(--space-sm)' }}>Chưa có client nào</h3>
                        <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)', marginBottom: 'var(--space-lg)' }}>
                            Tạo client đầu tiên để bắt đầu quản lý dự án và feedback.
                        </p>
                        <button className="btn btn-primary" onClick={() => setShowForm(true)}>
                            <Plus size={16} /> Tạo Client đầu tiên
                        </button>
                    </div>
                )}

                {/* Client grid */}
                {!loading && clients.length > 0 && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 'var(--space-md)' }}>
                        {clients.map(client => {
                            const projectCount = client.projects?.[0]?.count ?? 0;
                            return (
                                <div
                                    key={client.id}
                                    className="card card-interactive"
                                    onClick={() => navigate(`/clients/${client.id}`)}
                                    style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)', cursor: 'pointer' }}
                                >
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                        <div style={{
                                            width: 44, height: 44,
                                            background: 'linear-gradient(135deg, rgba(78,205,196,0.15), rgba(59,130,246,0.15))',
                                            borderRadius: 'var(--radius-md)',
                                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                                            fontSize: 18, fontWeight: 700, color: 'var(--color-accent)'
                                        }}>
                                            {client.name.charAt(0).toUpperCase()}
                                        </div>
                                        <button
                                            className="btn btn-ghost"
                                            onClick={(e) => handleDelete(client.id, e)}
                                            style={{ padding: 4, minWidth: 'auto', color: 'var(--color-text-muted)' }}
                                            title="Xóa client"
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                    </div>
                                    <div>
                                        <h3 style={{ fontSize: 'var(--text-base)', marginBottom: 2 }}>{client.name}</h3>
                                        <div style={{ display: 'flex', gap: 'var(--space-md)', fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
                                            {client.contact_email && (
                                                <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                                                    <Mail size={11} /> {client.contact_email}
                                                </span>
                                            )}
                                            {client.contact_phone && (
                                                <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                                                    <Phone size={11} /> {client.contact_phone}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                    <div style={{
                                        display: 'flex', alignItems: 'center', gap: 6,
                                        fontSize: 'var(--text-xs)', color: 'var(--color-accent)',
                                        marginTop: 'auto', paddingTop: 'var(--space-sm)',
                                        borderTop: '1px solid var(--color-border)'
                                    }}>
                                        <FolderOpen size={13} />
                                        {projectCount} dự án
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
