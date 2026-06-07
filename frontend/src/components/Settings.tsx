import { useState } from 'react';
import { Settings as SettingsIcon, Plus, Info, AlertTriangle, ShieldCheck } from 'lucide-react';

interface SettingsProps {
  configEnv: any;
  onAddDevice: (deviceData: any) => Promise<boolean>;
}

export const Settings = ({ configEnv, onAddDevice }: SettingsProps) => {
  const [name, setName] = useState('');
  const [host, setHost] = useState('');
  const [deviceType, setDeviceType] = useState('cisco_ios');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [secret, setSecret] = useState('');
  const [isMonitored, setIsMonitored] = useState(true);

  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !host || !username || !password) {
      setMessage({ text: 'Please fill in all required fields.', type: 'error' });
      return;
    }

    // Basic IP validation
    const ipPattern = /^(\d{1,3}\.){3}\d{1,3}$/;
    if (!ipPattern.test(host)) {
      setMessage({ text: 'Please enter a valid IPv4 address.', type: 'error' });
      return;
    }

    setSubmitting(true);
    setMessage(null);

    const success = await onAddDevice({
      name,
      host,
      device_type: deviceType,
      username,
      password,
      secret: secret || password,
      is_monitored: isMonitored
    });

    setSubmitting(false);

    if (success) {
      setMessage({ text: `Device ${name} (${host}) successfully added to inventory.`, type: 'success' });
      // Reset form
      setName('');
      setHost('');
      setUsername('');
      setPassword('');
      setSecret('');
    } else {
      setMessage({ text: 'Failed to add device. Verify the host IP is unique.', type: 'error' });
    }
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
      
      {/* Left Column: System Configurations & Environment Variables */}
      <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <SettingsIcon size={20} color="var(--primary)" />
          <h3>System Settings & Profile</h3>
        </div>

        {configEnv ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
            
            {/* Active Environment Banner */}
            <div className={`env-badge ${configEnv.environment}`} style={{ justifyContent: 'flex-start', padding: '16px' }}>
              {configEnv.environment === 'demo' ? (
                <>
                  <AlertTriangle size={20} />
                  <div>
                    <div style={{ fontWeight: 700 }}>Simulation Profile (Active)</div>
                    <div style={{ textTransform: 'none', fontSize: '0.75rem', marginTop: '2px', fontWeight: 400 }}>
                      Currently running in DEMO mode. Network SSH and ping operations are mocked with realistic telemetry metrics.
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <ShieldCheck size={20} />
                  <div>
                    <div style={{ fontWeight: 700 }}>Production Profile (Active)</div>
                    <div style={{ textTransform: 'none', fontSize: '0.75rem', marginTop: '2px', fontWeight: 400 }}>
                      Live connections. Pings use real ICMP calls and backups trigger actual SSH handshakes to BPCL network switches.
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Config Parameter Rows */}
            <div className="glass-panel" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div className="flex-between" style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '8px' }}>
                <span className="text-muted">Ping Frequency:</span>
                <span className="badge-text mono">Every {configEnv.ping_interval}s</span>
              </div>
              
              <div className="flex-between" style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '8px' }}>
                <span className="text-muted">Performance Metric Polling:</span>
                <span className="badge-text mono">Every {configEnv.metrics_interval}s</span>
              </div>

              <div className="flex-between" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '6px' }}>
                <span className="text-muted">Storage Backup Directory:</span>
                <span className="mono" style={{ fontSize: '0.8rem', color: 'var(--primary)', wordBreak: 'break-all', background: 'rgba(0,0,0,0.2)', padding: '6px 10px', borderRadius: '6px', width: '100%' }}>
                  {configEnv.backup_path}
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '8px', fontSize: '0.8rem', color: 'var(--text-muted)', background: 'rgba(255,255,255,0.02)', padding: '12px', borderRadius: '8px', border: '1px dashed var(--border-color)' }}>
              <Info size={18} style={{ flexShrink: 0, marginTop: '2px' }} color="var(--primary)" />
              <p>
                To edit these values (e.g. swap from <code>demo</code> to <code>production</code> or change intervals), modify the variables in the root <code>.env</code> file on the server hosting this container and restart the server.
              </p>
            </div>
            
          </div>
        ) : (
          <p className="text-muted">Loading settings telemetry...</p>
        )}
      </div>

      {/* Right Column: Register a New Device */}
      <div className="glass-panel">
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '20px' }}>
          <Plus size={20} color="var(--primary)" />
          <h3>Register New Device</h3>
        </div>

        {message && (
          <div 
            style={{ 
              padding: '12px', 
              borderRadius: '8px', 
              marginBottom: '16px',
              fontSize: '0.85rem',
              fontWeight: 500,
              backgroundColor: message.type === 'success' ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
              color: message.type === 'success' ? 'var(--color-up)' : 'var(--color-down)',
              border: `1px solid ${message.type === 'success' ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)'}`
            }}
          >
            {message.text}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="form-group">
            <label>Device Name (Alias) *</label>
            <input 
              type="text" 
              className="form-control" 
              placeholder="e.g. Switch_3_1_Access"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label>IP Address (IPv4) *</label>
            <input 
              type="text" 
              className="form-control" 
              placeholder="e.g. 10.81.3.1"
              value={host}
              onChange={(e) => setHost(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label>Device Type / Protocol *</label>
            <select 
              className="form-control"
              value={deviceType}
              onChange={(e) => setDeviceType(e.target.value)}
            >
              <option value="cisco_ios">Cisco IOS Switch/Router (Netmiko SSH)</option>
              <option value="linux">Linux Server (SSH)</option>
              <option value="firewall">Firewall / Security Appliance</option>
            </select>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
            <div className="form-group">
              <label>SSH Username *</label>
              <input 
                type="text" 
                className="form-control" 
                placeholder="br_bina"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label>SSH Password *</label>
              <input 
                type="password" 
                className="form-control" 
                placeholder="••••••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label>Enable Mode Secret (Defaults to SSH Password)</label>
            <input 
              type="password" 
              className="form-control" 
              placeholder="••••••••••••"
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', margin: '5px 0' }}>
            <input 
              type="checkbox" 
              id="isMonitoredCheck"
              style={{ width: '16px', height: '16px', cursor: 'pointer' }}
              checked={isMonitored}
              onChange={(e) => setIsMonitored(e.target.checked)}
            />
            <label htmlFor="isMonitoredCheck" style={{ margin: 0, cursor: 'pointer', userSelect: 'none' }}>
              Include in background ping monitoring and statistics
            </label>
          </div>

          <button 
            type="submit" 
            className="btn btn-primary"
            style={{ width: '100%', marginTop: '10px' }}
            disabled={submitting}
          >
            {submitting ? 'Registering...' : 'Register Device'}
          </button>
        </form>
      </div>

    </div>
  );
};
