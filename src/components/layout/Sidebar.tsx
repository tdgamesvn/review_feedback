import { useNavigate, useLocation } from 'react-router-dom';
import { Image, Film, LayoutDashboard, Settings, Users } from 'lucide-react';

export default function Sidebar() {
    const navigate = useNavigate();
    const location = useLocation();

    const navItems = [
        { path: '/', label: 'Dashboard', icon: LayoutDashboard },
        { path: '/clients', label: 'Clients', icon: Users },
        { path: '/art-review', label: 'Art Review', icon: Image },
        { path: '/anim-review', label: 'Animation Review', icon: Film },
        { path: '/settings', label: 'Settings', icon: Settings },
    ];

    return (
        <>
            <div className="sidebar-header">
                <div className="sidebar-logo">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                        <circle cx="12" cy="12" r="3" />
                    </svg>
                    Review & Feedback
                </div>
            </div>

            <div className="sidebar-section">
                <div className="sidebar-section-title">Navigation</div>
                {navItems.map(item => {
                    const Icon = item.icon;
                    const isActive = location.pathname === item.path ||
                        (item.path !== '/' && location.pathname.startsWith(item.path));
                    return (
                        <div
                            key={item.path}
                            className={`tree-node ${isActive ? 'active' : ''}`}
                            onClick={() => navigate(item.path)}
                        >
                            <Icon size={16} />
                            <span>{item.label}</span>
                        </div>
                    );
                })}
            </div>
        </>
    );
}
