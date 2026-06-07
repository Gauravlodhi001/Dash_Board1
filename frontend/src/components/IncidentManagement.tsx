import React, { useState, useMemo } from 'react';
import { AlertTriangle, Clock, ShieldAlert, CheckCircle2, Search } from 'lucide-react';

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

interface IncidentManagementProps {
  tickets: Ticket[];
  onAcknowledgeTicket: (id: string) => void;
  onResolveTicket: (id: string) => void;
}

export const IncidentManagement: React.FC<IncidentManagementProps> = ({
  tickets,
  onAcknowledgeTicket,
  onResolveTicket
}) => {
  const [filter, setFilter] = useState<'all' | 'open' | 'acknowledged' | 'resolved'>('open');
  const [searchTerm, setSearchTerm] = useState('');

  // Filtering and searching tickets
  const filteredTickets = useMemo(() => {
    return tickets.filter(t => {
      // Filter status
      if (filter === 'open' && t.status !== 'open') return false;
      if (filter === 'acknowledged' && t.status !== 'acknowledged') return false;
      if (filter === 'resolved' && t.status !== 'resolved') return false;
      
      // Search switch name, IP, ticket ID
      const query = searchTerm.toLowerCase();
      const matchesSearch = 
        t.deviceName.toLowerCase().includes(query) ||
        t.host.toLowerCase().includes(query) ||
        t.id.toLowerCase().includes(query);

      return matchesSearch;
    });
  }, [tickets, filter, searchTerm]);

  // Count metrics for quick reference
  const openCount = tickets.filter(t => t.status === 'open').length;
  const ackCount = tickets.filter(t => t.status === 'acknowledged').length;
  const resolvedCount = tickets.filter(t => t.status === 'resolved').length;

  return (
    <div>
      {/* Search and Filters Toolbar */}
      <div className="glass-panel" style={{ marginBottom: '25px', display: 'flex', flexWrap: 'wrap', gap: '20px', justifyContent: 'space-between', alignItems: 'center' }}>
        
        {/* Filter Pills */}
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button 
            className={`btn ${filter === 'open' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '8px 16px', fontSize: '0.85rem' }}
            onClick={() => setFilter('open')}
          >
            Open ({openCount})
          </button>
          <button 
            className={`btn ${filter === 'acknowledged' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '8px 16px', fontSize: '0.85rem' }}
            onClick={() => setFilter('acknowledged')}
          >
            Acknowledged ({ackCount})
          </button>
          <button 
            className={`btn ${filter === 'resolved' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '8px 16px', fontSize: '0.85rem' }}
            onClick={() => setFilter('resolved')}
          >
            Resolved ({resolvedCount})
          </button>
          <button 
            className={`btn ${filter === 'all' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '8px 16px', fontSize: '0.85rem' }}
            onClick={() => setFilter('all')}
          >
            All Tickets ({tickets.length})
          </button>
        </div>

        {/* Search Input Box */}
        <div style={{ position: 'relative', minWidth: '280px' }}>
          <Search size={16} color="var(--text-muted)" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
          <input 
            type="text" 
            placeholder="Search Switch Name, IP, Ticket ID..." 
            className="form-control"
            style={{ paddingLeft: '36px', height: '38px', fontSize: '0.85rem' }}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

      </div>

      {/* Grid of Ticket Cards */}
      {filteredTickets.length > 0 ? (
        <div className="tickets-grid">
          {filteredTickets.map((ticket) => {
            const isCritical = ticket.severity === 'critical';
            return (
              <div 
                key={ticket.id} 
                className={`glass-panel ticket-card ${ticket.status === 'resolved' ? 'resolved' : 'pulse-glow'} ${ticket.severity === 'medium' ? 'warning' : ''}`}
                style={ticket.status === 'resolved' ? { borderLeftColor: 'var(--color-up)' } : {}}
              >
                {/* Card Header (ID & Status Badge) */}
                <div className="flex-between">
                  <span className="ticket-id-badge">{ticket.id}</span>
                  <span className={`ticket-status-pill ${ticket.status}`}>
                    {ticket.status}
                  </span>
                </div>
                
                {/* Switch Info */}
                <div className="ticket-device-info">
                  <div className="ticket-device-name">{ticket.deviceName}</div>
                  <div className="ticket-device-host">{ticket.host}</div>
                </div>
                
                {/* Meta details */}
                <div className="ticket-meta">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <ShieldAlert size={14} color={isCritical ? 'var(--color-down)' : 'var(--color-degraded)'} />
                    <span>Severity: <span className={`ticket-severity ${ticket.severity}`}>{isCritical ? 'CRITICAL (RTO)' : 'MEDIUM (Loss)'}</span></span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Clock size={14} />
                    <span>Detected: <span className="mono">{ticket.detectedTime}</span></span>
                  </div>
                  {ticket.status === 'resolved' && ticket.resolvedTime && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <CheckCircle2 size={14} color="var(--color-up)" />
                      <span>Resolved: <span className="mono" style={{ color: 'var(--color-up)' }}>{ticket.resolvedTime}</span></span>
                    </div>
                  )}
                </div>
                
                {/* Card Actions */}
                <div className="ticket-actions">
                  {ticket.status === 'open' && (
                    <button 
                      className="btn btn-secondary" 
                      style={{ padding: '6px 12px', fontSize: '0.75rem', flex: 1 }} 
                      onClick={() => onAcknowledgeTicket(ticket.id)}
                    >
                      Acknowledge
                    </button>
                  )}
                  {ticket.status !== 'resolved' && (
                    <button 
                      className="btn btn-primary" 
                      style={{ padding: '6px 12px', fontSize: '0.75rem', flex: 1 }} 
                      onClick={() => onResolveTicket(ticket.id)}
                    >
                      Resolve Ticket
                    </button>
                  )}
                  {ticket.status === 'resolved' && (
                    <div className="text-center text-up" style={{ width: '100%', fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-up)' }}>
                      Ticket Resolved
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="glass-panel text-center text-muted" style={{ padding: '40px' }}>
          <CheckCircle2 size={32} color="var(--color-up)" style={{ marginBottom: '12px' }} />
          <div>No tickets found matching the selected filters.</div>
        </div>
      )}
    </div>
  );
};
