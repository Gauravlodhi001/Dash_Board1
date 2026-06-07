import os
import sys
import pytest

# Add backend directory to sys.path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from db.security import encrypt_value, decrypt_value
from services.queue import BackupQueueManager

def test_encryption_decryption():
    """Verify that credentials are encrypted correctly and decrypted to their original value."""
    test_password = "BPCL_SuperSecret_123!"
    
    # Encrypt
    encrypted = encrypt_value(test_password)
    assert encrypted != test_password
    assert len(encrypted) > 0
    
    # Decrypt
    decrypted = decrypt_value(encrypted)
    assert decrypted == test_password

def test_queue_manager_deduplication():
    """Verify that BackupQueueManager prevents concurrent executions on the same host."""
    host = "10.118.125.10"
    queue_mgr = BackupQueueManager()
    
    # First lock acquisition should succeed
    assert queue_mgr.acquire_lock(host) is True
    
    # Second acquisition for the same host should fail
    assert queue_mgr.acquire_lock(host) is False
    assert queue_mgr.is_locked(host) is True
    
    # Release lock
    queue_mgr.release_lock(host)
    assert queue_mgr.is_locked(host) is False
    
    # Re-acquisition should now succeed
    assert queue_mgr.acquire_lock(host) is True
    queue_mgr.release_lock(host)
