import os
from pathlib import Path
from dotenv import load_dotenv

# Search for .env in current directory or parent directory
env_path = Path(__file__).resolve().parent.parent / ".env"
if env_path.exists():
    load_dotenv(dotenv_path=env_path)
else:
    load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./network_monitor.db")
METRICS_DATABASE_URL = os.getenv("METRICS_DATABASE_URL", "sqlite:///./metrics.db")
BACKUP_PATH = os.getenv("BACKUP_PATH", "./backups")
PING_INTERVAL = int(os.getenv("PING_INTERVAL", "15"))
METRICS_INTERVAL = int(os.getenv("METRICS_INTERVAL", "300"))
SECRET_KEY = os.getenv("SECRET_KEY", "bpcl_master_encryption_key_32_bytes_long!")
ENVIRONMENT = os.getenv("ENVIRONMENT", "demo").lower()

# Ensure backup path exists
os.makedirs(BACKUP_PATH, exist_ok=True)
