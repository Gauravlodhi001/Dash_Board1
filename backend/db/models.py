from datetime import datetime
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime
from db.database import Base

class Device(Base):
    __tablename__ = "devices"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    host = Column(String, unique=True, index=True, nullable=False)
    device_type = Column(String, default="cisco_ios")
    username = Column(String, nullable=False)
    password_encrypted = Column(String, nullable=False)
    secret_encrypted = Column(String, nullable=False)
    status = Column(String, default="UNKNOWN")  # UP, DEGRADED, DOWN, UNKNOWN
    last_seen = Column(DateTime, nullable=True)
    last_latency = Column(Float, default=0.0)
    last_packet_loss = Column(Float, default=0.0)
    last_cpu = Column(Float, default=0.0)
    last_memory = Column(Float, default=0.0)
    is_monitored = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

class Backup(Base):
    __tablename__ = "backups"

    id = Column(Integer, primary_key=True, index=True)
    device_host = Column(String, index=True, nullable=False)
    timestamp = Column(DateTime, default=datetime.utcnow)
    file_name = Column(String, nullable=False)
    file_path = Column(String, nullable=False)
    config_hash = Column(String, nullable=False)  # SHA-256 of the configuration
    status = Column(String, nullable=False)  # SUCCESS, FAILED
    error_message = Column(String, nullable=True)

class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    timestamp = Column(DateTime, default=datetime.utcnow)
    username = Column(String, default="system")
    action = Column(String, nullable=False)  # e.g., ADD_DEVICE, TRIGGER_BACKUP
    device_host = Column(String, nullable=True)
    source_ip = Column(String, nullable=True)
    details = Column(String, nullable=True)

class Metric(Base):
    __tablename__ = "metrics"

    id = Column(Integer, primary_key=True, index=True)
    device_host = Column(String, index=True, nullable=False)
    timestamp = Column(DateTime, index=True, default=datetime.utcnow)
    latency = Column(Float, default=0.0)
    packet_loss = Column(Float, default=0.0)
    cpu_utilization = Column(Float, default=0.0)
    memory_utilization = Column(Float, default=0.0)
    is_mocked = Column(Boolean, default=False)
