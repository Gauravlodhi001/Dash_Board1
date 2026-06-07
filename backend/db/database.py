from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker
from config import DATABASE_URL, METRICS_DATABASE_URL

# Connect arguments for SQLite to allow multi-threaded access (important for background worker threads)
connect_args = {}
if DATABASE_URL.startswith("sqlite"):
    connect_args = {"check_same_thread": False}

# Engine and Sessions for config metadata (Devices, Backups, AuditLogs)
config_engine = create_engine(DATABASE_URL, connect_args=connect_args)
ConfigSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=config_engine)

# Connect arguments for SQLite Metrics DB
connect_args_metrics = {}
if METRICS_DATABASE_URL.startswith("sqlite"):
    connect_args_metrics = {"check_same_thread": False}

# Engine and Sessions for metrics (Time-Series)
metrics_engine = create_engine(METRICS_DATABASE_URL, connect_args=connect_args_metrics)
MetricsSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=metrics_engine)

Base = declarative_base()

# Helper functions to yield database sessions
def get_config_db():
    db = ConfigSessionLocal()
    try:
        yield db
    finally:
        db.close()

def get_metrics_db():
    db = MetricsSessionLocal()
    try:
        yield db
    finally:
        db.close()
