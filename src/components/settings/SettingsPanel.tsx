import { useState, useEffect } from 'react';
import { Key, Save, CheckCircle, AlertCircle } from 'lucide-react';
import { getClickUpToken, saveClickUpToken } from '../../services/feedback';

export default function SettingsPanel() {
    const [apiToken, setApiToken] = useState('');
    const [teamId, setTeamId] = useState('');
    const [saving, setSaving] = useState(false);
    const [hasToken, setHasToken] = useState(false);
    const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

    useEffect(() => {
        loadToken();
    }, []);

    const loadToken = async () => {
        const { data } = await getClickUpToken();
        if (data) {
            setHasToken(true);
            setApiToken(data.api_token ? '••••••••••' + data.api_token.slice(-4) : '');
            setTeamId(data.team_id || '');
        }
    };

    const handleSave = async () => {
        if (!apiToken || apiToken.includes('•')) {
            setMessage({ type: 'error', text: 'Please enter a valid API token' });
            return;
        }
        setSaving(true);
        setMessage(null);
        try {
            await saveClickUpToken(apiToken, teamId);
            setHasToken(true);
            setMessage({ type: 'success', text: 'ClickUp token saved successfully!' });
            setApiToken('••••••••••' + apiToken.slice(-4));
        } catch (err) {
            setMessage({ type: 'error', text: 'Failed to save token. Please try again.' });
        } finally {
            setSaving(false);
        }
    };

    return (
        <div style={{
            padding: 'var(--space-lg)',
            maxWidth: 480,
        }}>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)', marginBottom: 'var(--space-xl)' }}>
                <Key size={18} /> ClickUp Settings
            </h3>

            <div className="form-group">
                <label className="form-label" htmlFor="settings-clickup-token">
                    Personal API Token
                    {hasToken && <CheckCircle size={12} color="var(--color-success)" style={{ marginLeft: 6 }} />}
                </label>
                <input
                    id="settings-clickup-token"
                    type="password"
                    className="input"
                    placeholder="pk_xxxx..."
                    value={apiToken}
                    onChange={(e) => setApiToken(e.target.value)}
                    onFocus={() => { if (apiToken.includes('•')) setApiToken(''); }}
                />
                <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', marginTop: 'var(--space-xs)' }}>
                    Find it at: ClickUp &rarr; Settings &rarr; Apps &rarr; API Token
                </p>
            </div>

            <div className="form-group">
                <label className="form-label" htmlFor="settings-team-id">Team ID (optional)</label>
                <input
                    id="settings-team-id"
                    type="text"
                    className="input"
                    placeholder="Your ClickUp team/workspace ID"
                    value={teamId}
                    onChange={(e) => setTeamId(e.target.value)}
                />
            </div>

            {message && (
                <div style={{
                    display: 'flex', alignItems: 'center', gap: 'var(--space-sm)',
                    padding: 'var(--space-sm) var(--space-md)',
                    borderRadius: 'var(--radius-md)',
                    background: message.type === 'success' ? 'var(--color-success-subtle)' : 'var(--color-danger-subtle)',
                    color: message.type === 'success' ? 'var(--color-success)' : 'var(--color-danger)',
                    fontSize: 'var(--text-sm)',
                    marginBottom: 'var(--space-md)',
                }}>
                    {message.type === 'success' ? <CheckCircle size={14} /> : <AlertCircle size={14} />}
                    {message.text}
                </div>
            )}

            <button
                className="btn btn-primary"
                onClick={handleSave}
                disabled={saving}
            >
                {saving ? <span className="spinner" style={{ width: 14, height: 14 }} /> : <Save size={14} />}
                Save Settings
            </button>
        </div>
    );
}
