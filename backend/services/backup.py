import gzip
import hashlib
import os
from datetime import datetime
from sqlalchemy.orm import Session
from config import BACKUP_PATH
from db.database import ConfigSessionLocal
from db.models import Backup, Device, AuditLog
from db.security import decrypt_value
from collectors.cisco import CiscoIOSCollector
from services.queue import BackupQueueManager

def execute_device_backup(host: str, triggered_by: str = "system", source_ip: str = "127.0.0.1") -> dict:
    """
    Runs configuration backup for a single device, checks for configuration modifications,
    compresses output with gzip, and logs success/failure metrics + audit trail.
    """
    queue_mgr = BackupQueueManager()
    
    # Try to acquire lock to prevent concurrent runs on the same device
    if not queue_mgr.acquire_lock(host):
        return {
            "status": "FAILED",
            "message": f"Backup for {host} is already in progress.",
            "timestamp": datetime.utcnow()
        }

    db = ConfigSessionLocal()
    try:
        # 1. Fetch Device from DB
        device = db.query(Device).filter(Device.host == host).first()
        if not device:
            return {
                "status": "FAILED",
                "message": f"Device {host} not found in database.",
                "timestamp": datetime.utcnow()
            }

        # 2. Decrypt credentials
        username = device.username
        password = decrypt_value(device.password_encrypted)
        secret = decrypt_value(device.secret_encrypted)

        print(f"[BACKUP] Starting backup for {host}...")
        
        # 3. Instantiate collector (dynamically chosen based on type, defaults to Cisco)
        if device.device_type == "cisco_ios":
            collector = CiscoIOSCollector(host, username, password, secret)
        else:
            collector = CiscoIOSCollector(host, username, password, secret) # Fallback

        # 4. Fetch config
        start_time = time_now = datetime.utcnow()
        config_text = collector.backup_config()
        
        # 5. Compute SHA-256 hash of the configuration
        config_hash = hashlib.sha256(config_text.encode("utf-8")).hexdigest()

        # 6. Check last successful backup in DB
        last_backup = db.query(Backup).filter(
            Backup.device_host == host,
            Backup.status == "SUCCESS"
        ).order_by(Backup.timestamp.desc()).first()

        # Check if config has changed
        if last_backup and last_backup.config_hash == config_hash:
            # Config is unchanged! Reuse previous backup record to save disk space
            print(f"[BACKUP] Configuration for {host} is unchanged. Skipping disk write.")
            new_backup = Backup(
                device_host=host,
                timestamp=time_now,
                file_name=last_backup.file_name,
                file_path=last_backup.file_path,
                config_hash=config_hash,
                status="SUCCESS",
                error_message="Configuration unchanged. Database reference updated."
            )
            db.add(new_backup)
            
            # Log Audit Trail
            audit = AuditLog(
                timestamp=time_now,
                username=triggered_by,
                action="BACKUP_DEVICE",
                device_host=host,
                source_ip=source_ip,
                details=f"Backup completed. Configuration unchanged. Hash: {config_hash[:10]}..."
            )
            db.add(audit)
            db.commit()
            
            return {
                "status": "SUCCESS",
                "message": "Configuration unchanged. Reference updated.",
                "file_name": last_backup.file_name,
                "timestamp": time_now
            }

        # Config has changed (or no previous backup exists)! Write a new compressed file
        timestamp_str = time_now.strftime("%Y%m%d_%H%M%S")
        file_name = f"{host}_running_config_{timestamp_str}.txt.gz"
        file_path = os.path.join(BACKUP_PATH, file_name)

        # Write config to disk as a Gzipped file
        with gzip.open(file_path, "wt", encoding="utf-8") as f:
            f.write(config_text)

        new_backup = Backup(
            device_host=host,
            timestamp=time_now,
            file_name=file_name,
            file_path=file_path,
            config_hash=config_hash,
            status="SUCCESS"
        )
        db.add(new_backup)

        # Log Audit Trail
        audit = AuditLog(
            timestamp=time_now,
            username=triggered_by,
            action="BACKUP_DEVICE",
            device_host=host,
            source_ip=source_ip,
            details=f"Backup completed. New file created: {file_name}. Hash: {config_hash[:10]}..."
        )
        db.add(audit)
        db.commit()
        
        print(f"[BACKUP SUCCESS] Configuration backup saved for {host}: {file_name}")
        return {
            "status": "SUCCESS",
            "message": f"Backup completed. New file created: {file_name}",
            "file_name": file_name,
            "timestamp": time_now
        }

    except Exception as e:
        time_now = datetime.utcnow()
        err_msg = str(e)
        print(f"[BACKUP FAILED] Error backing up {host}: {err_msg}")
        
        # Log failure to backups list
        failed_backup = Backup(
            device_host=host,
            timestamp=time_now,
            file_name="",
            file_path="",
            config_hash="",
            status="FAILED",
            error_message=err_msg
        )
        db.add(failed_backup)
        
        # Log Audit Trail
        audit = AuditLog(
            timestamp=time_now,
            username=triggered_by,
            action="BACKUP_DEVICE_FAILED",
            device_host=host,
            source_ip=source_ip,
            details=f"Backup failed: {err_msg}"
        )
        db.add(audit)
        db.commit()

        return {
            "status": "FAILED",
            "message": err_msg,
            "timestamp": time_now
        }
    finally:
        db.close()
        # Ensure we always release lock
        queue_mgr.release_lock(host)
