import { useEffect, useState } from 'react';
import { Download, RefreshCw, CheckCircle2, XCircle, ClipboardList } from 'lucide-react';

interface BackupManagerProps {
  onTriggerBackupAll: () => void;
  isAnyBackupRunning: boolean;
}

export const BackupManager = ({ 
  onTriggerBackupAll, 
  isAnyBackupRunning 
}: BackupManagerProps) => {
  const [backups, setBackups] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const fetchBackupData = async () => {
      try {
        setLoading(true);
        // Fetch completed backups list
        const backupsRes = await fetch('http://localhost:8000/api/backups');
        const backupsData = await backupsRes.json();
        setBackups(backupsData);

        // Fetch audit logs
        const auditRes = await fetch('http://localhost:8000/api/audit-logs');
        const auditData = await auditRes.json();
        setAuditLogs(auditData);
      } catch (e) {
        console.error("Failed to load backup manager logs:", e);
      } finally {
        setLoading(false);
      }
    };

    fetchBackupData();
  }, [refreshKey]);

  const handleRefresh = () => {
    setRefreshKey(prev => prev + 1);
  };

  const handleDownloadAllZip = () => {
    window.open('http://localhost:8000/api/backups/download-zip', '_blank');
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '3fr 2fr', gap: '20px' }}>
      
      {/* Left Column: Configuration Backups Registry */}
      <div className="glass-panel">
        <div className="flex-between" style={{ marginBottom: '20px', gap: '10px', flexWrap: 'wrap' }}>
          <div>
            <h3>Configuration Backup Registry</h3>
            <p className="text-muted" style={{ fontSize: '0.8rem', marginTop: '2px' }}>
              Historical logs and downloadable gzipped configuration files.
            </p>
          </div>
          
          <div className="flex-gap-10">
            {/* Backup All Button */}
            <button 
              className="btn btn-primary"
              onClick={onTriggerBackupAll}
              disabled={isAnyBackupRunning}
            >
              <RefreshCw size={16} className={isAnyBackupRunning ? 'spin' : ''} />
              {isAnyBackupRunning ? 'Backing Up All...' : 'Backup All Devices'}
            </button>

            {/* Download All ZIP Button */}
            <button 
              className="btn btn-secondary"
              onClick={handleDownloadAllZip}
              title="Download Latest Configs for all Devices in a single ZIP file"
            >
              <Download size={16} /> Download ZIP
            </button>

            <button 
              className="btn btn-secondary"
              onClick={handleRefresh}
              style={{ padding: '10px' }}
              title="Refresh logs"
            >
              <RefreshCw size={16} />
            </button>
          </div>
        </div>

        {/* Backups List Table */}
        <div className="table-container" style={{ maxHeight: '60vh', overflowY: 'auto' }}>
          {loading ? (
            <div className="text-center" style={{ padding: '40px 0' }}>
              <RefreshCw size={24} className="spin" style={{ color: 'var(--primary)' }} />
              <p style={{ marginTop: '10px', color: 'var(--text-muted)' }}>Loading registry logs...</p>
            </div>
          ) : backups.length > 0 ? (
            <table className="custom-table" style={{ fontSize: '0.85rem' }}>
              <thead>
                <tr>
                  <th>Device IP</th>
                  <th>Timestamp</th>
                  <th>Config SHA-256</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Download</th>
                </tr>
              </thead>
              <tbody>
                {backups.map(b => (
                  <tr key={b.id}>
                    <td className="mono" style={{ color: 'var(--primary)', fontWeight: 600 }}>{b.device_host}</td>
                    <td>{new Date(b.timestamp).toLocaleString()}</td>
                    <td className="mono" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      {b.status === 'SUCCESS' ? (
                        <span title={b.config_hash}>{b.config_hash.substring(0, 10)}...</span>
                      ) : (
                        <span style={{ color: 'var(--color-down)' }}>—</span>
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        {b.status === 'SUCCESS' ? (
                          <>
                            <CheckCircle2 size={12} color="var(--color-up)" />
                            <span style={{ color: 'var(--color-up)', fontWeight: 600 }}>Success</span>
                          </>
                        ) : (
                          <>
                            <XCircle size={12} color="var(--color-down)" />
                            <span 
                              style={{ color: 'var(--color-down)', fontWeight: 600, cursor: 'help' }}
                              title={b.error_message || "Unknown error"}
                            >
                              Failed
                            </span>
                          </>
                        )}
                      </div>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      {b.status === 'SUCCESS' ? (
                        <a 
                          href={`http://localhost:8000/api/backups/download/${b.id}`}
                          className="btn btn-secondary"
                          style={{ padding: '4px 8px', fontSize: '0.75rem' }}
                          download
                        >
                          <Download size={12} /> Gzip
                        </a>
                      ) : (
                        <button 
                          className="btn btn-secondary" 
                          style={{ padding: '4px 8px', fontSize: '0.75rem', opacity: 0.3 }}
                          disabled
                        >
                          N/A
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="text-center text-muted" style={{ padding: '40px 0' }}>
              No configuration backups captured yet. Trigger "Backup All Devices" above to generate backups.
            </div>
          )}
        </div>
      </div>

      {/* Right Column: Audit Trail Logs */}
      <div className="glass-panel">
        <div className="flex-between" style={{ marginBottom: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <ClipboardList size={20} color="var(--primary)" />
            <h3>Administrative Audit Trail</h3>
          </div>
        </div>

        {/* Audit Logs List */}
        <div style={{ maxHeight: '65vh', overflowY: 'auto', paddingRight: '5px' }}>
          {loading ? (
            <div className="text-center" style={{ padding: '40px 0' }}>
              <p className="text-muted">Loading audit logs...</p>
            </div>
          ) : auditLogs.length > 0 ? (
            <div className="audit-list">
              {auditLogs.map(log => {
                let statusClass = '';
                if (log.action.includes('SUCCESS') || log.action === 'BACKUP_DEVICE') {
                  statusClass = 'backup-success';
                } else if (log.action.includes('FAILED') || log.action.includes('ERROR')) {
                  statusClass = 'backup-fail';
                }

                return (
                  <div key={log.id} className={`audit-item ${statusClass}`}>
                    <div className="audit-time">
                      {new Date(log.timestamp).toLocaleString()} | Operator: {log.username}
                    </div>
                    <div className="audit-title">
                      <span>{log.action}</span>
                      <span className="mono" style={{ fontSize: '0.8rem', color: 'var(--primary)' }}>
                        {log.device_host || 'Global'}
                      </span>
                    </div>
                    <div className="audit-desc">
                      {log.details}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center text-muted" style={{ padding: '40px 0' }}>
              No administrative logs recorded.
            </div>
          )}
        </div>
      </div>

    </div>
  );
};
