import time
import threading
from datetime import datetime
from concurrent.futures import ThreadPoolExecutor
from sqlalchemy.orm import Session

from config import PING_INTERVAL, METRICS_INTERVAL, ENVIRONMENT
from db.database import ConfigSessionLocal, MetricsSessionLocal
from db.models import Device, Metric
from db.security import decrypt_value
from collectors.cisco import CiscoIOSCollector

# ThreadPoolExecutor to run pings and SSH polls concurrently
executor = ThreadPoolExecutor(max_workers=20)
worker_thread = None
stop_event = threading.Event()

def ping_device_worker(device_id: int):
    """Worker task to ping a single device and save status + metrics."""
    config_db = ConfigSessionLocal()
    metrics_db = MetricsSessionLocal()
    try:
        # Load device
        device = config_db.query(Device).filter(Device.id == device_id).first()
        if not device or not device.is_monitored:
            return

        # Decrypt password for real connections
        username = device.username
        password = decrypt_value(device.password_encrypted)
        secret = decrypt_value(device.secret_encrypted)

        # Get Collector
        if device.device_type == "cisco_ios":
            collector = CiscoIOSCollector(device.host, username, password, secret)
        else:
            collector = CiscoIOSCollector(device.host, username, password, secret)

        # Execute ping
        ping_res = collector.ping()
        
        # Update device status in configuration DB
        time_now = datetime.utcnow()
        device.status = ping_res["state"]
        device.last_latency = ping_res["latency"]
        device.last_packet_loss = ping_res["packet_loss"]
        if ping_res["reachable"]:
            device.last_seen = time_now
        
        config_db.commit()

        # Insert record into time-series metrics DB
        metric_record = Metric(
            device_host=device.host,
            timestamp=time_now,
            latency=ping_res["latency"],
            packet_loss=ping_res["packet_loss"],
            cpu_utilization=device.last_cpu,       # Use last known CPU/Memory
            memory_utilization=device.last_memory,
            is_mocked=(ENVIRONMENT == "demo")
        )
        metrics_db.add(metric_record)
        metrics_db.commit()

    except Exception as e:
        print(f"[WORKER ERROR] Ping failed for device ID {device_id}: {e}")
    finally:
        config_db.close()
        metrics_db.close()

def metrics_device_worker(device_id: int):
    """Worker task to poll CPU & Memory for a single device and save to DB."""
    config_db = ConfigSessionLocal()
    metrics_db = MetricsSessionLocal()
    try:
        # Load device
        device = config_db.query(Device).filter(Device.id == device_id).first()
        if not device or not device.is_monitored:
            return

        # Decrypt password for real connections
        username = device.username
        password = decrypt_value(device.password_encrypted)
        secret = decrypt_value(device.secret_encrypted)

        # Get Collector
        if device.device_type == "cisco_ios":
            collector = CiscoIOSCollector(device.host, username, password, secret)
        else:
            collector = CiscoIOSCollector(device.host, username, password, secret)

        # Execute metrics check
        metrics_res = collector.get_metrics()
        
        # Update device statistics in configuration DB
        time_now = datetime.utcnow()
        device.last_cpu = metrics_res["cpu_utilization"]
        device.last_memory = metrics_res["memory_utilization"]
        config_db.commit()

        # Insert record into metrics DB
        metric_record = Metric(
            device_host=device.host,
            timestamp=time_now,
            latency=device.last_latency,
            packet_loss=0.0,
            cpu_utilization=metrics_res["cpu_utilization"],
            memory_utilization=metrics_res["memory_utilization"],
            is_mocked=(ENVIRONMENT == "demo")
        )
        metrics_db.add(metric_record)
        metrics_db.commit()

        print(f"[WORKER] Polled metrics for {device.host}: CPU={metrics_res['cpu_utilization']}%, Mem={metrics_res['memory_utilization']}%")

    except Exception as e:
        print(f"[WORKER ERROR] Metrics poll failed for device ID {device_id}: {e}")
    finally:
        config_db.close()
        metrics_db.close()

def ping_loop():
    """Periodic background loop for device ping checks."""
    print("[WORKER] Starting ping monitoring loop...")
    last_ping_time = 0
    
    while not stop_event.is_set():
        current_time = time.time()
        
        if current_time - last_ping_time >= PING_INTERVAL:
            last_ping_time = current_time
            db = ConfigSessionLocal()
            try:
                # Get list of monitored device IDs
                monitored_device_ids = [
                    d.id for d in db.query(Device).filter(Device.is_monitored == True).all()
                ]
                
                # Submit tasks to thread pool
                for d_id in monitored_device_ids:
                    executor.submit(ping_device_worker, d_id)
                    
            except Exception as e:
                print(f"[WORKER LOOP ERROR] Ping loop exception: {e}")
            finally:
                db.close()
                
        time.sleep(1)

def metrics_loop():
    """Periodic background loop for performance metrics checks."""
    print("[WORKER] Starting metrics polling loop...")
    # Trigger first metrics poll after 5 seconds to populate data quickly, then poll regularly
    last_metrics_time = time.time() - METRICS_INTERVAL + 5
    
    while not stop_event.is_set():
        current_time = time.time()
        
        if current_time - last_metrics_time >= METRICS_INTERVAL:
            last_metrics_time = current_time
            db = ConfigSessionLocal()
            try:
                # Get list of monitored device IDs
                monitored_device_ids = [
                    d.id for d in db.query(Device).filter(Device.is_monitored == True).all()
                ]
                
                # Submit tasks to thread pool
                for d_id in monitored_device_ids:
                    executor.submit(metrics_device_worker, d_id)
                    
            except Exception as e:
                print(f"[WORKER LOOP ERROR] Metrics loop exception: {e}")
            finally:
                db.close()
                
        time.sleep(1)

def start_background_workers():
    """Starts the background monitoring threads."""
    global worker_thread, stop_event
    stop_event.clear()
    
    ping_thread = threading.Thread(target=ping_loop, daemon=True)
    metrics_thread = threading.Thread(target=metrics_loop, daemon=True)
    
    ping_thread.start()
    metrics_thread.start()

def stop_background_workers():
    """Stops the background monitoring threads."""
    stop_event.set()
    executor.shutdown(wait=True)
    print("[WORKER] Background workers stopped.")
