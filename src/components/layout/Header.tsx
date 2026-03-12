import { supabase } from '../../config/supabase';
import { PanelLeft, LogOut, User } from 'lucide-react';

interface HeaderProps {
    sidebarCollapsed: boolean;
    onToggleSidebar: () => void;
}

export default function Header({ sidebarCollapsed, onToggleSidebar }: HeaderProps) {
    const handleLogout = async () => {
        await supabase.auth.signOut();
    };

    return (
        <header className="app-header">
            <button
                className="btn btn-icon btn-ghost"
                onClick={onToggleSidebar}
                title={sidebarCollapsed ? 'Show sidebar' : 'Hide sidebar'}
            >
                <PanelLeft size={18} />
            </button>

            <div style={{ flex: 1 }} />

            <button className="btn btn-ghost btn-sm" onClick={handleLogout}>
                <LogOut size={14} />
                Logout
            </button>
        </header>
    );
}
