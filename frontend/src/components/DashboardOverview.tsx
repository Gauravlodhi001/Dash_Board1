import React, { useState, useMemo } from 'react';
import { 
  Server, 
  Activity, 
  Database, 
  Clock, 
  CheckCircle2, 
  XCircle, 
  AlertTriangle,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Search
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar
} from 'recharts';

interface Ticket {
  id: string;
  deviceName: string;
  host: string;
  detectedTime: string;
  severity: 'critical' | 'medium' | 'low';
  status: 'open' | 'acknowledged' | 'resolved';
  resolvedTime?: string;
  lastUpdated?: string;
}

interface DashboardOverviewProps {
  stats: any;
  devices: any[];
  tickets: Ticket[];
  onAcknowledgeTicket: (id: string) => void;
  onResolveTicket: (id: string) => void;
}

export const DashboardOverview: React.FC<DashboardOverviewProps> = ({ 
  stats, 
  devices, 
  tickets,
  onAcknowledgeTicket,
  onResolveTicket
}) => {
  const [activeFilter, setActiveFilter] = useState<'all' | 'open' | 'acknowledged' | 'resolved' | 'critical' | 'medium' | 'low'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortField, setSortField] = useState<'deviceName' | 'status' | 'severity' | 'detectedTime'>('detectedTime');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');

  if (!stats) return <div className="glass-panel text-center">Loading dashboard analytics...</div>;

  // Calculate active RTO devices count
  const activeRtoCount = devices.filter(
    d => d.status === 'DOWN' || (d.last_packet_loss !== undefined && d.last_packet_loss > 0)
  ).length;

  // 1. Data for Status Pie Chart
  const statusData = [
    { name: 'Up', value: stats.devices.up, color: 'hsl(145, 80%, 45%)' },
    { name: 'Degraded', value: stats.devices.degraded, color: 'hsl(35, 92%, 55%)' },
    { name: 'Down', value: stats.devices.down, color: 'hsl(355, 90%, 55%)' },
    { name: 'Unknown', value: stats.devices.unknown, color: 'hsl(215, 15%, 45%)' },
  ].filter(d => d.value > 0);

  // 2. Data for CPU/RAM Bar Chart (Top 6 devices by CPU utilization)
  const utilizationData = [...devices]
    .filter(d => d.status !== 'DOWN' && d.status !== 'UNKNOWN')
    .sort((a, b) => b.last_cpu - a.last_cpu)
    .slice(0, 6)
    .map(d => ({
      name: d.name || d.host,
      CPU: d.last_cpu,
      Memory: d.last_memory
    }));

  // 3. Simulated/Mock Latency Timeline (showing general system ping health over the last 12 hours)
  const timelineData = [
    { time: '04:00', 'Core Network': 12.4, 'Branch Office': 28.5 },
    { time: '06:00', 'Core Network': 14.2, 'Branch Office': 29.1 },
    { time: '08:00', 'Core Network': 18.5, 'Branch Office': 35.4 },
    { time: '10:00', 'Core Network': 22.1, 'Branch Office': 42.1 },
    { time: '12:00', 'Core Network': 15.8, 'Branch Office': 33.2 },
    { time: '14:00', 'Core Network': 13.9, 'Branch Office': 31.0 },
    { time: '16:00', 'Core Network': stats.averages.latency, 'Branch Office': stats.averages.latency * 1.8 }
  ];

  // Sorting Handler
  const handleSort = (field: 'deviceName' | 'status' | 'severity' | 'detectedTime') => {
    if (sortField === field) {
      setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
  };

  // Render Sorting Icon Indicator
  const renderSortIcon = (field: 'deviceName' | 'status' | 'severity' | 'detectedTime') => {
    if (sortField !== field) return <ArrowUpDown size={12} style={{ marginLeft: '4px', opacity: 0.5 }} />;
    return sortDirection === 'asc' 
      ? <ArrowUp size={12} style={{ marginLeft: '4px', color: 'var(--primary)' }} />
      : <ArrowDown size={12} style={{ marginLeft: '4px', color: 'var(--primary)' }} />;
  };

  // Filter and Search tickets
  const filteredTickets = useMemo(() => {
    if (!tickets) return [];
    return tickets.filter(t => {
      // Filter status/severity
      if (activeFilter === 'open' && t.status !== 'open') return false;
      if (activeFilter === 'acknowledged' && t.status !== 'acknowledged') return false;
      if (activeFilter === 'resolved' && t.status !== 'resolved') return false;
      if (activeFilter === 'critical' && t.severity !== 'critical') return false;
      if (activeFilter === 'medium' && t.severity !== 'medium') return false;
      if (activeFilter === 'low' && t.severity !== 'low') return false;

      // Search matching Switch, IP, Ticket ID
      const query = searchTerm.toLowerCase();
      const matchesSearch = 
        t.deviceName.toLowerCase().includes(query) ||
        t.host.toLowerCase().includes(query) ||
        t.id.toLowerCase().includes(query);

      return matchesSearch;
    });
  }, [tickets, activeFilter, searchTerm]);

  // Sort filtered tickets
  const sortedTickets = useMemo(() => {
    const sorted = [...filteredTickets];
    sorted.sort((a, b) => {
      let valA = a[sortField] || '';
      let valB = b[sortField] || '';

      if (sortField === 'severity') {
        const weights = { critical: 4, high: 3, medium: 2, low: 1 };
        valA = weights[a.severity as 'critical' | 'high' | 'medium' | 'low'] || 0;
        valB = weights[b.severity as 'critical' | 'high' | 'medium' | 'low'] || 0;
      } else if (sortField === 'status') {
        const weights = { open: 3, acknowledged: 2, resolved: 1 };
        valA = weights[a.status as 'open' | 'acknowledged' | 'resolved'] || 0;
        valB = weights[b.status as 'open' | 'acknowledged' | 'resolved'] || 0;
      }

      if (valA < valB) return sortDirection === 'asc' ? -1 : 1;
      if (valA > valB) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });
    return sorted;
  }, [filteredTickets, sortField, sortDirection]);

  // Get current live device state
  const getDeviceState = (host: string) => {
    const dev = devices.find(d => d.host === host);
    return dev ? dev.status : 'UNKNOWN';
  };

  return (
    <div>
      {/* Aggregated Stats Cards */}
      <div className="stats-grid">
        {/* Total Devices */}
        <div className="glass-panel stat-card">
          <div className="stat-header">
            <span>Total Inspected Devices</span>
            <Server size={18} color="var(--primary)" />
          </div>
          <div className="stat-value">{stats.devices.total}</div>
          <div className="stat-footer">
            Active and configured in Inventory
          </div>
        </div>

        {/* Device Status */}
        <div className="glass-panel stat-card up">
          <div className="stat-header">
            <span>Online & Reachable</span>
            <CheckCircle2 size={18} color="var(--color-up)" />
          </div>
          <div className="stat-value text-up" style={{ color: 'var(--color-up)' }}>
            {stats.devices.up}
          </div>
          <div className="stat-footer">
            {stats.devices.degraded > 0 && (
              <span className="flex-gap-10" style={{ color: 'var(--color-degraded)' }}>
                <AlertTriangle size={14} /> {stats.devices.degraded} Degraded
              </span>
            )}
            {stats.devices.degraded === 0 && 'All services responding normally'}
          </div>
        </div>

        {/* Devices Down */}
        <div className="glass-panel stat-card down">
          <div className="stat-header">
            <span>Offline Devices</span>
            <XCircle size={18} color="var(--color-down)" />
          </div>
          <div className="stat-value" style={{ color: stats.devices.down > 0 ? 'var(--color-down)' : 'var(--text-primary)' }}>
            {stats.devices.down}
          </div>
          <div className="stat-footer">
            {stats.devices.down > 0 ? 'Urgent attention required' : 'No connection failures detected'}
          </div>
        </div>

        {/* Ping RTO Alerts Card */}
        <div className={`glass-panel stat-card ${activeRtoCount > 0 ? 'down' : 'up'}`} style={activeRtoCount > 0 ? { border: '1px solid var(--color-down)', boxShadow: '0 0 15px rgba(239, 68, 68, 0.15)' } : {}}>
          <div className="stat-header">
            <span>Ping RTO Alerts</span>
            <AlertTriangle size={18} color={activeRtoCount > 0 ? 'var(--color-down)' : 'var(--color-up)'} />
          </div>
          <div className="stat-value" style={{ color: activeRtoCount > 0 ? 'var(--color-down)' : 'var(--color-up)' }}>
            {activeRtoCount} <span style={{ fontSize: '1rem', color: 'var(--text-muted)' }}>Active</span>
          </div>
          <div className="stat-footer">
            {activeRtoCount > 0 ? `${activeRtoCount} device(s) experiencing RTO/drops` : 'All ping paths clear (0% loss)'}
          </div>
        </div>

        {/* Avg Latency */}
        <div className="glass-panel stat-card">
          <div className="stat-header">
            <span>Average Network Latency</span>
            <Clock size={18} color="var(--primary)" />
          </div>
          <div className="stat-value">{stats.averages.latency} <span style={{ fontSize: '1rem', color: 'var(--text-muted)' }}>ms</span></div>
          <div className="stat-footer">
            Across online routers/switches
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="charts-grid">
        {/* Left Chart: Latency Trends */}
        <div className="glass-panel">
          <div className="chart-title">
            <span>Network Latency History (12h)</span>
            <Activity size={16} color="var(--primary)" />
          </div>
          <div style={{ width: '100%', height: 300 }}>
            <ResponsiveContainer>
              <LineChart data={timelineData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                <XAxis dataKey="time" stroke="var(--text-muted)" fontSize={12} />
                <YAxis stroke="var(--text-muted)" fontSize={12} label={{ value: 'ms', angle: -90, position: 'insideLeft', fill: 'var(--text-muted)' }} />
                <Tooltip 
                  contentStyle={{ backgroundColor: 'hsl(223, 40%, 12%)', borderColor: 'var(--border-color)', borderRadius: '8px' }} 
                  labelStyle={{ color: 'var(--text-primary)' }}
                />
                <Legend verticalAlign="top" height={36} iconType="circle" />
                <Line type="monotone" dataKey="Core Network" stroke="var(--primary)" strokeWidth={2} activeDot={{ r: 8 }} />
                <Line type="monotone" dataKey="Branch Office" stroke="var(--accent)" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right Chart: Device Status Breakdown */}
        <div className="glass-panel">
          <div className="chart-title">
            <span>Status Distribution</span>
            <Database size={16} color="var(--primary)" />
          </div>
          <div style={{ width: '100%', height: 300, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
            {statusData.length > 0 ? (
              <ResponsiveContainer width="100%" height="80%">
                <PieChart>
                  <Pie
                    data={statusData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {statusData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ backgroundColor: 'hsl(223, 40%, 12%)', borderColor: 'var(--border-color)', borderRadius: '8px' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-muted">No device status data</div>
            )}
            <div style={{ display: 'flex', gap: '15px', flexWrap: 'wrap', justifyContent: 'center', fontSize: '0.8rem', marginTop: '10px' }}>
              {statusData.map((item, index) => (
                <div key={index} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: item.color }} />
                  <span>{item.name}: {item.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Recent Switch Incident Status Section */}
      <div className="tickets-section-title" style={{ marginTop: '30px', marginBottom: '15px' }}>
        <Activity size={18} color="var(--primary)" />
        <span>Recent Switch Incident Status</span>
      </div>

      <div className="glass-panel" style={{ padding: '20px', marginBottom: '25px' }}>
        {/* Toolbar: Filters & Search */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '15px', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
          {/* Filters Pills */}
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {(['all', 'open', 'acknowledged', 'resolved', 'critical', 'medium', 'low'] as const).map(f => (
              <button
                key={f}
                className={`btn ${activeFilter === f ? 'btn-primary' : 'btn-secondary'}`}
                style={{ padding: '6px 12px', fontSize: '0.8rem', textTransform: 'capitalize' }}
                onClick={() => setActiveFilter(f)}
              >
                {f}
              </button>
            ))}
          </div>

          {/* Search Box */}
          <div style={{ position: 'relative', minWidth: '260px' }}>
            <Search size={14} color="var(--text-muted)" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              placeholder="Search Switch, IP, Ticket..."
              className="form-control"
              style={{ paddingLeft: '32px', height: '34px', fontSize: '0.8rem' }}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        {/* Table Wrapper (Scrollable with Fixed height, sticky headers) */}
        <div className="table-scroll-wrapper">
          <table className="custom-table" style={{ tableLayout: 'fixed', width: '100%' }}>
            <colgroup>
              <col style={{ width: '14%' }} />
              <col style={{ width: '12%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '11%' }} />
              <col style={{ width: '11%' }} />
              <col style={{ width: '12%' }} />
              <col style={{ width: '12%' }} />
              <col style={{ width: '8%' }} />
              <col style={{ width: '10%' }} />
            </colgroup>
            <thead>
              <tr>
                <th onClick={() => handleSort('deviceName')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                  <div style={{ display: 'flex', alignItems: 'center' }}>
                    Switch Name {renderSortIcon('deviceName')}
                  </div>
                </th>
                <th>IP Address</th>
                <th onClick={() => handleSort('status')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                  <div style={{ display: 'flex', alignItems: 'center' }}>
                    Status {renderSortIcon('status')}
                  </div>
                </th>
                <th onClick={() => handleSort('severity')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                  <div style={{ display: 'flex', alignItems: 'center' }}>
                    Severity {renderSortIcon('severity')}
                  </div>
                </th>
                <th>Incident Type</th>
                <th>Ticket ID</th>
                <th onClick={() => handleSort('detectedTime')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                  <div style={{ display: 'flex', alignItems: 'center' }}>
                    Detected Time {renderSortIcon('detectedTime')}
                  </div>
                </th>
                <th>Last Updated</th>
                <th>Acked</th>
                <th>Current State</th>
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: Math.max(10, sortedTickets.length) }).map((_, index) => {
                const ticket = sortedTickets[index];
                if (ticket) {
                  const devState = getDeviceState(ticket.host);
                  const isCritical = ticket.severity === 'critical';
                  const isMedium = ticket.severity === 'medium';
                  const isLow = ticket.severity === 'low';
                  
                  // Severity labels and colors
                  let severityLabel = 'Low';
                  let severityColor = 'var(--color-unknown)';
                  if (isCritical) {
                    severityLabel = 'Critical';
                    severityColor = 'var(--color-down)';
                  } else if (isMedium) {
                    severityLabel = 'Medium';
                    severityColor = 'var(--color-degraded)';
                  } else if (ticket.severity === 'high') {
                    severityLabel = 'High';
                    severityColor = 'hsl(25, 95%, 50%)'; // Orange
                  } else if (isLow) {
                    severityLabel = 'Low';
                    severityColor = 'hsl(210, 100%, 55%)'; // Blue
                  }

                  // Status badge class
                  const statusClass = ticket.status === 'open' ? 'down' : ticket.status === 'acknowledged' ? 'degraded' : 'up';
                  
                  return (
                    <tr key={ticket.id} style={{ height: '44px' }}>
                      <td className="mono truncate" title={ticket.deviceName}>{ticket.deviceName}</td>
                      <td className="mono">{ticket.host}</td>
                      <td>
                        <span className={`status-badge ${statusClass}`} style={{ fontSize: '0.7rem', padding: '2px 6px' }}>
                          {ticket.status}
                        </span>
                      </td>
                      <td style={{ fontWeight: 600, color: severityColor }}>
                        {severityLabel}
                      </td>
                      <td>{isCritical ? 'RTO Outage' : 'Packet Loss'}</td>
                      <td className="mono" style={{ fontSize: '0.8rem' }}>{ticket.id}</td>
                      <td className="mono" style={{ fontSize: '0.75rem' }}>{ticket.detectedTime.split(',')[1]?.trim() || ticket.detectedTime}</td>
                      <td className="mono" style={{ fontSize: '0.75rem' }}>{(ticket.lastUpdated || ticket.detectedTime).split(',')[1]?.trim() || (ticket.lastUpdated || ticket.detectedTime)}</td>
                      <td>
                        <span style={{ 
                          color: ticket.status !== 'open' ? 'var(--color-up)' : 'var(--color-down)',
                          fontWeight: 700 
                        }}>
                          {ticket.status !== 'open' ? 'Yes' : 'No'}
                        </span>
                      </td>
                      <td>
                        <span className={`status-badge ${devState.toLowerCase()}`} style={{ fontSize: '0.7rem', padding: '2px 6px' }}>
                          {devState}
                        </span>
                      </td>
                    </tr>
                  );
                } else {
                  // Render empty placeholder row
                  return (
                    <tr key={`empty-${index}`} className="empty-row" style={{ height: '44px' }}>
                      {index === 0 && sortedTickets.length === 0 ? (
                        <td colSpan={10} className="text-center text-muted" style={{ verticalAlign: 'middle', fontSize: '0.85rem' }}>
                          No active incident data
                        </td>
                      ) : (
                        Array.from({ length: 10 }).map((_, colIndex) => (
                          <td key={colIndex}>&nbsp;</td>
                        ))
                      )}
                    </tr>
                  );
                }
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bottom Chart: Resource Utilization of Hot Spots */}
      <div className="glass-panel" style={{ marginBottom: '20px' }}>
        <div className="chart-title">
          <span>Active Resource Utilization (Top Devices)</span>
          <Activity size={16} color="var(--accent)" />
        </div>
        <div style={{ width: '100%', height: 280 }}>
          {utilizationData.length > 0 ? (
            <ResponsiveContainer>
              <BarChart data={utilizationData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                <XAxis dataKey="name" stroke="var(--text-muted)" fontSize={11} />
                <YAxis stroke="var(--text-muted)" fontSize={11} label={{ value: '%', angle: -90, position: 'insideLeft', fill: 'var(--text-muted)' }} />
                <Tooltip 
                  contentStyle={{ backgroundColor: 'hsl(223, 40%, 12%)', borderColor: 'var(--border-color)', borderRadius: '8px' }}
                />
                <Legend verticalAlign="top" height={36} />
                <Bar dataKey="CPU" fill="rgba(0, 229, 255, 0.75)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Memory" fill="rgba(157, 78, 221, 0.75)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="text-center text-muted" style={{ padding: '40px 0' }}>
              No performance metrics polled yet. Metrics poll runs every 5 minutes (configurable).
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
