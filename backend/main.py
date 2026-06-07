import io
import os
import zipfile
from datetime import datetime, timedelta
from typing import List, Optional
from fastapi import FastAPI, Depends, HTTPException, BackgroundTasks, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session

import config
from db.database import config_engine, metrics_engine, get_config_db, get_metrics_db
from db import models
from db.security import encrypt_value
from services.worker import start_background_workers, stop_background_workers
from services.backup import execute_device_backup
from services.queue import BackupQueueManager

# Initialize FastAPI App
app = FastAPI(title="BPCL Network Dashboard & Configuration Backup Manager")

# Enable CORS for frontend development
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:8000",
        "http://127.0.0.1:8000"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# -------------------------------------------------------------
# Database Bootstrap and Startup Events
# -------------------------------------------------------------
@app.on_event("startup")
def startup_event():
    print("[SERVER] Creating database tables...")
    # Create specific tables on specific engines
    models.Device.__table__.create(bind=config_engine, checkfirst=True)
    models.Backup.__table__.create(bind=config_engine, checkfirst=True)
    models.AuditLog.__table__.create(bind=config_engine, checkfirst=True)
    models.Metric.__table__.create(bind=metrics_engine, checkfirst=True)

    # Ensure last_packet_loss column exists in devices table (SQLite migration check)
    try:
        from sqlalchemy import inspect, text
        inspector = inspect(config_engine)
        columns = [c['name'] for c in inspector.get_columns('devices')]
        if 'last_packet_loss' not in columns:
            print("[SERVER] Migrating database: adding last_packet_loss to devices table...")
            with config_engine.begin() as conn:
                conn.execute(text("ALTER TABLE devices ADD COLUMN last_packet_loss FLOAT DEFAULT 0.0"))
    except Exception as e:
        print(f"[SERVER WARNING] Database migration check failed: {e}")

    # Pre-populate device list if empty
    db = next(get_config_db())
    try:
        device_count = db.query(models.Device).count()
        if device_count == 0:
            print("[SERVER] Database is empty. Bootstrapping 36 Cisco devices from L2_Cisco.py...")
            bootstrap_devices(db)
    finally:
        db.close()

    # Start background workers
    start_background_workers()
    print("[SERVER] Background workers launched successfully.")

@app.on_event("shutdown")
def shutdown_event():
    stop_background_workers()
    print("[SERVER] Shutdown completed.")


def bootstrap_devices(db: Session):
    devices_data = [
        {"name": "Switch_3_1", "host": "10.81.3.1"},
        {"name": "Switch_3_2", "host": "10.81.3.2"},
        {"name": "Switch_3_3", "host": "10.81.3.3"},
        {"name": "Switch_3_4", "host": "10.81.3.4"},
        {"name": "Switch_3_5", "host": "10.81.3.5"},
        {"name": "Switch_3_6", "host": "10.81.3.6"},
        {"name": "Core_125_4", "host": "10.118.125.4"},
        {"name": "Switch_125_10", "host": "10.118.125.10"},
        {"name": "Switch_125_100", "host": "10.118.125.100"},
        {"name": "Switch_125_101", "host": "10.118.125.101"},
        {"name": "Switch_125_102", "host": "10.118.125.102"},
        {"name": "Router_125_11", "host": "10.118.125.11"},
        {"name": "Switch_125_122", "host": "10.118.125.122"},
        {"name": "Switch_125_133", "host": "10.118.125.133"},
        {"name": "Switch_125_134", "host": "10.118.125.134"},
        {"name": "Switch_125_165", "host": "10.118.125.165"},
        {"name": "Switch_125_174", "host": "10.118.125.174"},
        {"name": "Switch_125_208", "host": "10.118.125.208"},
        {"name": "Switch_125_40", "host": "10.118.125.40"},
        {"name": "Switch_125_237", "host": "10.118.125.237"},
        {"name": "Switch_125_250", "host": "10.118.125.250"},
        {"name": "Switch_125_251", "host": "10.118.125.251"},
        {"name": "Switch_56_19", "host": "10.118.56.19"},
        {"name": "Switch_125_120", "host": "10.118.125.120"},
        {"name": "Switch_56_20", "host": "10.118.56.20"},
        {"name": "Switch_125_246", "host": "10.118.125.246"},
        {"name": "Switch_125_247", "host": "10.118.125.247"},
        {"name": "Switch_125_231", "host": "10.118.125.231"},
        {"name": "Switch_125_155", "host": "10.118.125.155"},
        {"name": "Switch_125_149", "host": "10.118.125.149"},
        {"name": "Switch_125_252", "host": "10.118.125.252"},
        {"name": "Switch_125_230", "host": "10.118.125.230"},
        {"name": "Switch_125_140", "host": "10.118.125.140"},
        {"name": "Switch_125_124", "host": "10.118.125.124"},
        {"name": "Switch_125_125", "host": "10.118.125.125"},
        {"name": "Switch_125_123", "host": "10.118.125.123"}
    ]

    username = "br_bina"
    raw_pass = "Netw0rk@07580#"
    
    # Encrypt passwords
    encrypted_pass = encrypt_value(raw_pass)
    encrypted_sec = encrypt_value(raw_pass)

    for item in devices_data:
        device = models.Device(
            name=item["name"],
            host=item["host"],
            device_type="cisco_ios",
            username=username,
            password_encrypted=encrypted_pass,
            secret_encrypted=encrypted_sec,
            status="UNKNOWN",
            is_monitored=True
        )
        db.add(device)
    
    db.commit()
    print(f"[SERVER] Successfully imported {len(devices_data)} devices.")

# -------------------------------------------------------------
# Pydantic Schemas
# -------------------------------------------------------------
class DeviceCreate(BaseModel):
    name: str
    host: str
    device_type: str = "cisco_ios"
    username: str
    password: str
    secret: Optional[str] = None
    is_monitored: bool = True

class DeviceUpdate(BaseModel):
    name: Optional[str] = None
    host: Optional[str] = None
    device_type: Optional[str] = None
    username: Optional[str] = None
    password: Optional[str] = None
    secret: Optional[str] = None
    is_monitored: Optional[bool] = None

# -------------------------------------------------------------
# API Endpoints
# -------------------------------------------------------------

@app.get("/api/health")
def health_check():
    return {
        "status": "healthy",
        "environment": config.ENVIRONMENT,
        "timestamp": datetime.utcnow()
    }

@app.get("/api/config-env")
def get_config_env():
    return {
        "environment": config.ENVIRONMENT,
        "ping_interval": config.PING_INTERVAL,
        "metrics_interval": config.METRICS_INTERVAL,
        "backup_path": os.path.abspath(config.BACKUP_PATH),
    }

@app.get("/api/devices")
def list_devices(db: Session = Depends(get_config_db)):
    devices = db.query(models.Device).all()
    # Mask encrypted credentials for security API response
    result = []
    for d in devices:
        result.append({
            "id": d.id,
            "name": d.name,
            "host": d.host,
            "device_type": d.device_type,
            "username": d.username,
            "status": d.status,
            "last_seen": d.last_seen,
            "last_latency": d.last_latency,
            "last_packet_loss": d.last_packet_loss,
            "last_cpu": d.last_cpu,
            "last_memory": d.last_memory,
            "is_monitored": d.is_monitored,
            "is_locked": BackupQueueManager().is_locked(d.host)
        })
    return result

@app.post("/api/devices")
def create_device(device_in: DeviceCreate, db: Session = Depends(get_config_db)):
    # Check if host exists
    existing = db.query(models.Device).filter(models.Device.host == device_in.host).first()
    if existing:
        raise HTTPException(status_code=400, detail="Device with this IP/Host already exists.")

    new_device = models.Device(
        name=device_in.name,
        host=device_in.host,
        device_type=device_in.device_type,
        username=device_in.username,
        password_encrypted=encrypt_value(device_in.password),
        secret_encrypted=encrypt_value(device_in.secret or device_in.password),
        is_monitored=device_in.is_monitored,
        status="UNKNOWN"
    )
    db.add(new_device)
    
    # Audit log
    audit = models.AuditLog(
        action="ADD_DEVICE",
        device_host=device_in.host,
        details=f"Device {device_in.name} added."
    )
    db.add(audit)
    db.commit()
    return {"message": "Device created successfully", "host": device_in.host}

@app.put("/api/devices/{device_id}")
def update_device(device_id: int, device_in: DeviceUpdate, db: Session = Depends(get_config_db)):
    device = db.query(models.Device).filter(models.Device.id == device_id).first()
    if not device:
        raise HTTPException(status_code=404, detail="Device not found")

    if device_in.name is not None:
        device.name = device_in.name
    if device_in.host is not None:
        device.host = device_in.host
    if device_in.device_type is not None:
        device.device_type = device_in.device_type
    if device_in.username is not None:
        device.username = device_in.username
    if device_in.password is not None:
        device.password_encrypted = encrypt_value(device_in.password)
    if device_in.secret is not None:
        device.secret_encrypted = encrypt_value(device_in.secret)
    if device_in.is_monitored is not None:
        device.is_monitored = device_in.is_monitored

    # Audit log
    audit = models.AuditLog(
        action="UPDATE_DEVICE",
        device_host=device.host,
        details="Device settings updated."
    )
    db.add(audit)
    db.commit()
    return {"message": "Device updated successfully"}

@app.delete("/api/devices/{device_id}")
def delete_device(device_id: int, db: Session = Depends(get_config_db)):
    device = db.query(models.Device).filter(models.Device.id == device_id).first()
    if not device:
        raise HTTPException(status_code=404, detail="Device not found")

    db.delete(device)
    
    # Audit log
    audit = models.AuditLog(
        action="DELETE_DEVICE",
        device_host=device.host,
        details=f"Device {device.name} removed from inventory."
    )
    db.add(audit)
    db.commit()
    return {"message": "Device deleted successfully"}

@app.get("/api/devices/{host}/metrics")
def get_device_metrics(host: str, limit: int = 50, db: Session = Depends(get_metrics_db)):
    """Fetch historical latency, loss, and utilization data for charts."""
    metrics = db.query(models.Metric).filter(
        models.Metric.device_host == host
    ).order_by(models.Metric.timestamp.desc()).limit(limit).all()
    
    # Reverse to chronological order
    metrics.reverse()
    
    return [
        {
            "timestamp": m.timestamp,
            "latency": m.latency,
            "packet_loss": m.packet_loss,
            "cpu": m.cpu_utilization,
            "memory": m.memory_utilization
        }
        for m in metrics
    ]

# -------------------------------------------------------------
# Configuration Backup Endpoints
# -------------------------------------------------------------

def run_background_backup(host: str, username: str, client_ip: str):
    execute_device_backup(host, triggered_by=username, source_ip=client_ip)

@app.post("/api/devices/{host}/backup")
def trigger_backup(host: str, background_tasks: BackgroundTasks):
    """Triggers manual configuration backup for a specific device."""
    # Run the backup in a background task
    background_tasks.add_task(run_background_backup, host, "web_admin", "127.0.0.1")
    return {"message": f"Backup job successfully queued for {host}."}

@app.post("/api/backup/all")
def trigger_backup_all(background_tasks: BackgroundTasks, db: Session = Depends(get_config_db)):
    """Triggers configuration backups for all monitored devices in parallel queues."""
    monitored_devices = db.query(models.Device).filter(models.Device.is_monitored == True).all()
    queued_hosts = []
    
    for d in monitored_devices:
        # Check if already locked, to prevent double logs
        if not BackupQueueManager().is_locked(d.host):
            background_tasks.add_task(run_background_backup, d.host, "web_admin", "127.0.0.1")
            queued_hosts.append(d.host)
            
    # Audit log
    audit = models.AuditLog(
        action="TRIGGER_BULK_BACKUP",
        details=f"Manual backup triggered for {len(queued_hosts)} devices: {', '.join(queued_hosts[:5])}..."
    )
    db.add(audit)
    db.commit()
    
    return {
        "message": f"Backup jobs queued for {len(queued_hosts)} devices.",
        "queued_devices": queued_hosts
    }

@app.get("/api/backups")
def get_backups_list(db: Session = Depends(get_config_db)):
    """Returns a list of all backup events."""
    backups = db.query(models.Backup).order_by(models.Backup.timestamp.desc()).limit(100).all()
    return [
        {
            "id": b.id,
            "device_host": b.device_host,
            "timestamp": b.timestamp,
            "file_name": b.file_name,
            "config_hash": b.config_hash,
            "status": b.status,
            "error_message": b.error_message
        }
        for b in backups
    ]

@app.get("/api/backups/download/{backup_id}")
def download_backup_file(backup_id: int, db: Session = Depends(get_config_db)):
    """Downloads a specific compressed running configuration file."""
    backup = db.query(models.Backup).filter(models.Backup.id == backup_id).first()
    if not backup or backup.status != "SUCCESS":
        raise HTTPException(status_code=404, detail="Backup configuration file not found")
    
    file_path = backup.file_path
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="Physical file was deleted or moved from server storage.")

    # Return FileResponse (fastapi automatically handles file streaming)
    return FileResponse(
        path=file_path,
        media_type="application/gzip",
        filename=backup.file_name
    )

@app.get("/api/backups/download-zip")
def download_all_backups_zip(db: Session = Depends(get_config_db)):
    """
    Finds the LATEST successful backup file for each device and packages them
    all into a single downloadable ZIP archive in-memory.
    """
    # Query all devices
    devices = db.query(models.Device).all()
    
    # Create an in-memory byte buffer for the zip file
    zip_buffer = io.BytesIO()
    
    with zipfile.ZipFile(zip_buffer, "w", zipfile.ZIP_DEFLATED) as zip_file:
        added_files = set()
        
        for dev in devices:
            # Find the latest successful backup for this device
            latest = db.query(models.Backup).filter(
                models.Backup.device_host == dev.host,
                models.Backup.status == "SUCCESS"
            ).order_by(models.Backup.timestamp.desc()).first()
            
            if latest and latest.file_path and os.path.exists(latest.file_path):
                # Prevent adding duplicate paths
                if latest.file_path not in added_files:
                    added_files.add(latest.file_path)
                    # Add file to ZIP, rename to simple file name
                    zip_file.write(latest.file_path, arcname=latest.file_name)
                    
        if len(added_files) == 0:
            raise HTTPException(status_code=404, detail="No backup files exist to archive.")

    # Reset buffer position
    zip_buffer.seek(0)
    
    # Audit log
    audit = models.AuditLog(
        action="DOWNLOAD_ALL_BACKUPS_ZIP",
        details=f"Exported {len(added_files)} running configs in a single ZIP."
    )
    db.add(audit)
    db.commit()

    return StreamingResponse(
        zip_buffer,
        media_type="application/zip",
        headers={"Content-Disposition": "attachment; filename=bpcl_network_configs_backup.zip"}
    )

@app.get("/api/audit-logs")
def get_audit_logs(db: Session = Depends(get_config_db)):
    logs = db.query(models.AuditLog).order_by(models.AuditLog.timestamp.desc()).limit(150).all()
    return [
        {
            "id": l.id,
            "timestamp": l.timestamp,
            "username": l.username,
            "action": l.action,
            "device_host": l.device_host,
            "source_ip": l.source_ip,
            "details": l.details
        }
        for l in logs
    ]

@app.get("/api/stats")
def get_dashboard_stats(db: Session = Depends(get_config_db), m_db: Session = Depends(get_metrics_db)):
    """Returns aggregated summary metrics for the main screen dashboard cards."""
    devices = db.query(models.Device).all()
    
    total = len(devices)
    up_count = sum(1 for d in devices if d.status == "UP")
    degraded_count = sum(1 for d in devices if d.status == "DEGRADED")
    down_count = sum(1 for d in devices if d.status == "DOWN")
    unknown_count = sum(1 for d in devices if d.status == "UNKNOWN")

    # Avg Latency across online devices
    online_latencies = [d.last_latency for d in devices if d.status in ("UP", "DEGRADED") and d.last_latency > 0]
    avg_latency = round(sum(online_latencies) / len(online_latencies), 1) if online_latencies else 0.0

    # Backups success rates (last 24 hours)
    one_day_ago = datetime.utcnow() - timedelta(days=1)
    last_day_backups = db.query(models.Backup).filter(models.Backup.timestamp >= one_day_ago).all()
    
    backup_total = len(last_day_backups)
    backup_success = sum(1 for b in last_day_backups if b.status == "SUCCESS")
    backup_failed = sum(1 for b in last_day_backups if b.status == "FAILED")
    
    backup_rate = round((backup_success / backup_total) * 100.0, 1) if backup_total > 0 else 100.0

    # Get average CPU and RAM across all devices
    cpu_list = [d.last_cpu for d in devices if d.last_cpu > 0]
    mem_list = [d.last_memory for d in devices if d.last_memory > 0]
    
    avg_cpu = round(sum(cpu_list) / len(cpu_list), 1) if cpu_list else 0.0
    avg_mem = round(sum(mem_list) / len(mem_list), 1) if mem_list else 0.0

    return {
        "devices": {
            "total": total,
            "up": up_count,
            "degraded": degraded_count,
            "down": down_count,
            "unknown": unknown_count
        },
        "averages": {
            "latency": avg_latency,
            "cpu": avg_cpu,
            "memory": avg_mem
        },
        "backups_24h": {
            "total": backup_total,
            "success": backup_success,
            "failed": backup_failed,
            "success_rate": backup_rate
        }
    }
