import { Routes, Route, Navigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { supabase } from './config/supabase';
import AppLayout from './components/layout/AppLayout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import ArtReviewPage from './pages/ArtReviewPage';
import AnimReviewPage from './pages/AnimReviewPage';
import SettingsPage from './pages/SettingsPage';
import ClientsPage from './pages/ClientsPage';
import ClientDetailPage from './pages/ClientDetailPage';
import ProjectDetailPage from './pages/ProjectDetailPage';
import type { Session } from '@supabase/supabase-js';

export default function App() {
    const [session, setSession] = useState<Session | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        supabase.auth.getSession().then(({ data: { session } }) => {
            setSession(session);
            setLoading(false);
        });

        const { data: { subscription } } = supabase.auth.onAuthStateChange(
            (_event, session) => {
                setSession(session);
            }
        );

        return () => subscription.unsubscribe();
    }, []);

    if (loading) {
        return (
            <div className="login-page">
                <div className="spinner" style={{ width: 40, height: 40 }} />
            </div>
        );
    }

    if (!session) {
        return <LoginPage />;
    }

    return (
        <AppLayout>
            <Routes>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/clients" element={<ClientsPage />} />
                <Route path="/clients/:clientId" element={<ClientDetailPage />} />
                <Route path="/projects/:projectId" element={<ProjectDetailPage />} />
                <Route path="/art-review" element={<ArtReviewPage />} />
                <Route path="/art-review/:taskId" element={<ArtReviewPage />} />
                <Route path="/anim-review" element={<AnimReviewPage />} />
                <Route path="/anim-review/:taskId" element={<AnimReviewPage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
        </AppLayout>
    );
}
