import SettingsPanel from '../components/settings/SettingsPanel';

export default function SettingsPage() {
    return (
        <div className="app-viewer" style={{ padding: 'var(--space-2xl)', overflowY: 'auto' }}>
            <div style={{ maxWidth: 600, margin: '0 auto' }}>
                <h1 style={{ marginBottom: 'var(--space-lg)' }}>Settings</h1>
                <div className="card">
                    <SettingsPanel />
                </div>
            </div>
        </div>
    );
}
