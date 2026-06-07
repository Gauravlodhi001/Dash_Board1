import { useState, useEffect } from 'react';
import { 
  Activity, 
  Server, 
  RefreshCw, 
  Settings as SettingsIcon, 
  Wifi,
  Database,
  AlertTriangle
} from 'lucide-react';
import { DashboardOverview } from './components/DashboardOverview';
import { DeviceList } from './components/DeviceList';
import { IncidentManagement } from './components/IncidentManagement';
import { BackupManager } from './components/BackupManager';
import { Settings } from './components/Settings';
import { DeviceDetailModal } from './components/DeviceDetailModal';

function App() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'inventory' | 'incidents' | 'backups' | 'settings'>('dashboard');
  const [devices, setDevices] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [configEnv, setConfigEnv] = useState<any>(null);
  const [selectedDevice, setSelectedDevice] = useState<any>(null);
  const [lastUpdated, setLastUpdated] = useState<string>('');
  const [refreshing, setRefreshing] = useState(false);

  // Load tickets from localStorage or start empty
  const [tickets, setTickets] = useState<any[]>(() => {
    const saved = localStorage.getItem('bpcl_tickets');
    return saved ? JSON.parse(saved) : [];
  });

  // Sync tickets to localStorage
  useEffect(() => {
    localStorage.setItem('bpcl_tickets', JSON.stringify(tickets));
  }, [tickets]);

  // Load configuration on mount
  useEffect(() => {
    const fetchConfig = async () => {
      try {
        const res = await fetch('http://localhost:8000/api/config-env');
        if (res.ok) {
          const data = await res.json();
          setConfigEnv(data);
        }
      } catch (e) {
        console.error("Failed to load environment configuration:", e);
      }
    };
    fetchConfig();
  }, []);

  const fetchData = async () => {
    try {
      setRefreshing(true);
      // Fetch devices
      const devRes = await fetch('http://localhost:8000/api/devices');
      if (devRes.ok) {
        const devData = await devRes.json();
        
        // Detect transitions and trigger alerts
        setDevices(prevDevices => {
          // Check if this is the initial load (prevDevices is empty)
          const isInitialLoad = prevDevices.length === 0;

          // Build a map of previous device statuses
          const prevStatusMap: Record<string, string> = {};
          const prevLossMap: Record<string, number> = {};
          prevDevices.forEach(d => {
            prevStatusMap[d.host] = d.status;
            prevLossMap[d.host] = d.last_packet_loss || 0.0;
          });

          devData.forEach((device: any) => {
            const prevStatus = prevStatusMap[device.host] || 'UNKNOWN';
            const prevLoss = prevLossMap[device.host] || 0.0;
            const currentStatus = device.status;
            const currentLoss = device.last_packet_loss || 0.0;

            const isRTO = currentStatus === 'DOWN' || currentLoss > 0;
            const wasRTO = prevStatus === 'DOWN' || prevLoss > 0;

            if (isRTO) {
              // Create or update ticket if device is DOWN or has packet loss
              setTickets(prevTickets => {
                const openTicket = prevTickets.find(t => t.host === device.host && t.status !== 'resolved');
                if (openTicket) {
                  // If severity changed (e.g., from warning/medium to critical), update it
                  const newSeverity = currentStatus === 'DOWN' ? 'critical' : 'medium';
                  if (openTicket.severity !== newSeverity) {
                    const now = new Date().toLocaleString();
                    return prevTickets.map(t => t.id === openTicket.id ? { ...t, severity: newSeverity, lastUpdated: now } : t);
                  }
                  return prevTickets;
                }

                // Create a new ticket
                const ticketId = `TK-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;
                const nowStr = new Date().toLocaleString();
                const newTicket = {
                  id: ticketId,
                  deviceName: device.name || 'Switch',
                  host: device.host,
                  detectedTime: nowStr,
                  lastUpdated: nowStr,
                  severity: currentStatus === 'DOWN' ? 'critical' : 'medium',
                  status: 'open',
                };
                return [newTicket, ...prevTickets];
              });
            } else {
              // Device is healthy (isRTO is false)
              // If it WAS previously in RTO, auto-resolve the active ticket
              if (wasRTO && !isInitialLoad) {
                setTickets(prevTickets => {
                  const now = new Date().toLocaleString();
                  return prevTickets.map(t => 
                    t.host === device.host && t.status !== 'resolved'
                      ? { ...t, status: 'resolved', resolvedTime: now, lastUpdated: now }
                      : t
                  );
                });
              }
            }
          });

          return devData;
        });
      }

      // Fetch stats
      const statsRes = await fetch('http://localhost:8000/api/stats');
      if (statsRes.ok) {
        const statsData = await statsRes.json();
        setStats(statsData);
      }

      setLastUpdated(new Date().toLocaleTimeString());
    } catch (e) {
      console.error("Failed to fetch dashboard updates:", e);
    } finally {
      setRefreshing(false);
    }
  };

  // Setup periodic polling for status updates (every 5 seconds)
  useEffect(() => {
    fetchData(); // Initial load
    const interval = setInterval(fetchData, 5000);
    return () => clearInterval(interval);
  }, []);

  // Check if any backups are running (device locked state)
  const isAnyBackupRunning = devices.some(d => d.is_locked);

  const handleTriggerBackup = async (host: string) => {
    try {
      const res = await fetch(`http://localhost:8000/api/devices/${host}/backup`, {
        method: 'POST'
      });
      if (res.ok) {
        setDevices(prev => 
          prev.map(d => d.host === host ? { ...d, is_locked: true } : d)
        );
      } else {
        alert(`Failed to queue backup for ${host}`);
      }
    } catch (e) {
      console.error("Backup trigger failed:", e);
    }
  };

  const handleTriggerBackupAll = async () => {
    try {
      const res = await fetch('http://localhost:8000/api/backup/all', {
        method: 'POST'
      });
      if (res.ok) {
        fetchData(); // Refresh to catch lock status
      } else {
        alert("Failed to trigger bulk backup.");
      }
    } catch (e) {
      console.error("Bulk backup trigger failed:", e);
    }
  };

  const handleDeleteDevice = async (id: number) => {
    try {
      const res = await fetch(`http://localhost:8000/api/devices/${id}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        fetchData(); // Refresh list
      } else {
        alert("Failed to delete device.");
      }
    } catch (e) {
      console.error("Delete device failed:", e);
    }
  };

  const handleAddDevice = async (deviceData: any): Promise<boolean> => {
    try {
      const res = await fetch('http://localhost:8000/api/devices', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(deviceData)
      });
      if (res.ok) {
        fetchData(); // Refresh list
        return true;
      }
      return false;
    } catch (e) {
      console.error("Add device failed:", e);
      return false;
    }
  };

  return (
    <div className="app-container">
      {/* Sidebar Navigation */}
      <aside className="sidebar">
        <div className="logo-container">
          <Wifi size={28} color="var(--primary)" style={{ filter: 'drop-shadow(0 0 8px var(--primary))' }} />
          <div>
            <div className="logo-text">BPCL NetOps</div>
            <div className="logo-subtext">Dashboard v1.0</div>
          </div>
        </div>

        <nav className="nav-list">
          <div 
            className={`nav-item ${activeTab === 'dashboard' ? 'active' : ''}`}
            onClick={() => setActiveTab('dashboard')}
          >
            <Activity size={18} />
            <span>Dashboard</span>
          </div>

          <div 
            className={`nav-item ${activeTab === 'inventory' ? 'active' : ''}`}
            onClick={() => setActiveTab('inventory')}
          >
            <Server size={18} />
            <span>Device Inventory</span>
          </div>

          <div 
            className={`nav-item ${activeTab === 'incidents' ? 'active' : ''}`}
            onClick={() => setActiveTab('incidents')}
            style={{ display: 'flex', alignItems: 'flex-start' }}
          >
            <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
            <span style={{ fontSize: '0.85rem', lineHeight: '1.2' }}>Active Incident Tickets (RTO & Outages)</span>
          </div>

          <div 
            className={`nav-item ${activeTab === 'backups' ? 'active' : ''}`}
            onClick={() => setActiveTab('backups')}
          >
            <Database size={18} />
            <span>Config Backups</span>
          </div>

          <div 
            className={`nav-item ${activeTab === 'settings' ? 'active' : ''}`}
            onClick={() => setActiveTab('settings')}
          >
            <SettingsIcon size={18} />
            <span>System Settings</span>
          </div>
        </nav>

        {/* Sidebar Footer (Active Profile Badge) */}
        <div className="sidebar-footer">
          {configEnv && (
            <div className={`env-badge ${configEnv.environment}`}>
              {configEnv.environment === 'demo' ? 'DEMO PROFILE' : 'PRODUCTION'}
            </div>
          )}
        </div>
      </aside>

      {/* Main Workspace */}
      <main className="main-workspace">
        
        {/* Header bar */}
        <header className="header">
          <div className="header-title">
            <h1 style={{ textTransform: 'capitalize' }}>
              {activeTab === 'dashboard' ? 'Network Telemetry Overview' : activeTab === 'inventory' ? 'Device Inventory' : activeTab === 'incidents' ? 'Active Incident Tickets (RTO & Outages)' : activeTab === 'backups' ? 'Backup Manager & Audit Logs' : 'System Configuration Settings'}
            </h1>
          </div>

          <div className="header-actions">
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Last Updated: <span className="mono" style={{ color: 'var(--text-primary)' }}>{lastUpdated || 'Loading...'}</span>
            </span>
            <button 
              className="btn btn-secondary" 
              onClick={fetchData} 
              disabled={refreshing}
              style={{ padding: '8px' }}
            >
              <RefreshCw size={14} className={refreshing ? 'spin' : ''} />
            </button>
          </div>
        </header>

        {/* Page Viewport Area */}
        <div className="page-viewport">
          {activeTab === 'dashboard' && (
            <DashboardOverview 
              stats={stats} 
              devices={devices} 
              tickets={tickets}
              onAcknowledgeTicket={(id) => {
                const now = new Date().toLocaleString();
                setTickets(prev => prev.map(t => t.id === id ? { ...t, status: 'acknowledged', lastUpdated: now } : t));
              }}
              onResolveTicket={(id) => {
                const now = new Date().toLocaleString();
                setTickets(prev => prev.map(t => t.id === id ? { ...t, status: 'resolved', resolvedTime: now, lastUpdated: now } : t));
              }}
            />
          )}

          {activeTab === 'inventory' && (
            <DeviceList 
              devices={devices}
              onTriggerBackup={handleTriggerBackup}
              onOpenDetails={setSelectedDevice}
              onDeleteDevice={handleDeleteDevice}
            />
          )}

          {activeTab === 'incidents' && (
            <IncidentManagement 
              tickets={tickets}
              onAcknowledgeTicket={(id) => {
                const now = new Date().toLocaleString();
                setTickets(prev => prev.map(t => t.id === id ? { ...t, status: 'acknowledged', lastUpdated: now } : t));
              }}
              onResolveTicket={(id) => {
                const now = new Date().toLocaleString();
                setTickets(prev => prev.map(t => t.id === id ? { ...t, status: 'resolved', resolvedTime: now, lastUpdated: now } : t));
              }}
            />
          )}

          {activeTab === 'backups' && (
            <BackupManager 
              onTriggerBackupAll={handleTriggerBackupAll}
              isAnyBackupRunning={isAnyBackupRunning}
            />
          )}

          {activeTab === 'settings' && (
            <Settings 
              configEnv={configEnv}
              onAddDevice={handleAddDevice}
            />
          )}
        </div>
      </main>

      {/* Device Detail Chart Modal Overlay */}
      {selectedDevice && (
        <DeviceDetailModal 
          device={selectedDevice}
          onClose={() => setSelectedDevice(null)}
        />
      )}

    </div>
  );
}

export default App;
