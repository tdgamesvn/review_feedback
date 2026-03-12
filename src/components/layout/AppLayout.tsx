import { useState, useEffect, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';

interface AppLayoutProps {
    children: ReactNode;
}

export default function AppLayout({ children }: AppLayoutProps) {
    const location = useLocation();
    const isReviewPage = location.pathname.startsWith('/anim-review') || location.pathname.startsWith('/art-review');
    const [sidebarCollapsed, setSidebarCollapsed] = useState(isReviewPage);

    // Auto-collapse sidebar on review pages for maximum screen space
    useEffect(() => {
        if (isReviewPage) {
            setSidebarCollapsed(true);
        }
    }, [isReviewPage]);

    return (
        <div className="app-layout">
            <aside className={`app-sidebar ${sidebarCollapsed ? 'collapsed' : ''}`}>
                <Sidebar />
            </aside>
            <div className="app-main">
                <Header
                    sidebarCollapsed={sidebarCollapsed}
                    onToggleSidebar={() => setSidebarCollapsed(!sidebarCollapsed)}
                />
                <div className="app-content">
                    {children}
                </div>
            </div>
        </div>
    );
}
