import { useNavigate } from 'react-router-dom';
import { Image, Film, ArrowRight, Users } from 'lucide-react';

export default function DashboardPage() {
    const navigate = useNavigate();

    return (
        <div className="app-viewer" style={{ padding: 'var(--space-2xl)', overflowY: 'auto' }}>
            <div style={{ maxWidth: 900, margin: '0 auto' }}>
                <h1 style={{ marginBottom: 'var(--space-sm)' }}>Welcome to Review & Feedback</h1>
                <p style={{ color: 'var(--color-text-muted)', marginBottom: 'var(--space-2xl)' }}>
                    Quản lý khách hàng, dự án và review assets.
                </p>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 'var(--space-lg)' }}>
                    {/* Clients Card */}
                    <div
                        className="card card-interactive"
                        onClick={() => navigate('/clients')}
                        style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}
                    >
                        <div style={{
                            width: 56, height: 56,
                            background: 'linear-gradient(135deg, rgba(78,205,196,0.15), rgba(59,130,246,0.15))',
                            borderRadius: 'var(--radius-lg)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center'
                        }}>
                            <Users size={28} color="var(--color-accent)" />
                        </div>
                        <div>
                            <h3 style={{ marginBottom: 'var(--space-xs)' }}>Clients & Projects</h3>
                            <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)', lineHeight: 1.6 }}>
                                Quản lý khách hàng, tạo dự án, và tổ chức review items theo từng dự án.
                            </p>
                        </div>
                        <div style={{
                            display: 'flex', alignItems: 'center', gap: 'var(--space-xs)',
                            color: 'var(--color-accent)', fontSize: 'var(--text-sm)', fontWeight: 500,
                            marginTop: 'auto'
                        }}>
                            Quản lý <ArrowRight size={14} />
                        </div>
                    </div>

                    {/* Art Review Card */}
                    <div
                        className="card card-interactive"
                        onClick={() => navigate('/art-review')}
                        style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}
                    >
                        <div style={{
                            width: 56, height: 56,
                            background: 'linear-gradient(135deg, rgba(139,92,246,0.15), rgba(59,130,246,0.15))',
                            borderRadius: 'var(--radius-lg)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center'
                        }}>
                            <Image size={28} color="var(--color-accent)" />
                        </div>
                        <div>
                            <h3 style={{ marginBottom: 'var(--space-xs)' }}>Art Review</h3>
                            <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)', lineHeight: 1.6 }}>
                                Upload PSD/PSB files, preview layers, annotate và submit feedback.
                            </p>
                        </div>
                        <div style={{
                            display: 'flex', alignItems: 'center', gap: 'var(--space-xs)',
                            color: 'var(--color-accent)', fontSize: 'var(--text-sm)', fontWeight: 500,
                            marginTop: 'auto'
                        }}>
                            Start Review <ArrowRight size={14} />
                        </div>
                    </div>

                    {/* Animation Review Card */}
                    <div
                        className="card card-interactive"
                        onClick={() => navigate('/anim-review')}
                        style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}
                    >
                        <div style={{
                            width: 56, height: 56,
                            background: 'linear-gradient(135deg, rgba(34,197,94,0.15), rgba(14,165,233,0.15))',
                            borderRadius: 'var(--radius-lg)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center'
                        }}>
                            <Film size={28} color="var(--color-success)" />
                        </div>
                        <div>
                            <h3 style={{ marginBottom: 'var(--space-xs)' }}>Animation Review</h3>
                            <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)', lineHeight: 1.6 }}>
                                Preview Spine 2D animations, annotate frames và submit feedback.
                            </p>
                        </div>
                        <div style={{
                            display: 'flex', alignItems: 'center', gap: 'var(--space-xs)',
                            color: 'var(--color-success)', fontSize: 'var(--text-sm)', fontWeight: 500,
                            marginTop: 'auto'
                        }}>
                            Start Review <ArrowRight size={14} />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
