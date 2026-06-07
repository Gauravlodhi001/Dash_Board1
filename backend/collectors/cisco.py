import socket
import time
from netmiko import ConnectHandler
import ping3
from collectors.base import BaseCollector
from config import ENVIRONMENT

class CiscoIOSCollector(BaseCollector):
    def ping(self) -> dict:
        """
        Pings the host using ICMP. If ICMP is blocked, checks if SSH port 22 is open.
        """
        if ENVIRONMENT == "demo":
            # Simulate latency between 5ms and 35ms, 0% packet loss
            import random
            time.sleep(0.1) # Simulate network lag
            is_up = random.random() > 0.05 # 5% chance of being down
            if not is_up:
                return {"reachable": False, "latency": 0.0, "packet_loss": 100.0, "state": "DOWN"}
            
            loss_chance = random.random()
            packet_loss = 0.0
            if loss_chance > 0.95:
                packet_loss = 33.3  # 1 out of 3 lost
            elif loss_chance > 0.98:
                packet_loss = 66.6
            
            # 5% chance of being degraded (ICMP blocked, SSH ok)
            is_degraded = random.random() > 0.95
            if is_degraded:
                return {"reachable": True, "latency": random.uniform(15.0, 45.0), "packet_loss": 100.0, "state": "DEGRADED"}
            
            return {"reachable": True, "latency": random.uniform(5.0, 25.0), "packet_loss": packet_loss, "state": "UP"}

        # Real Network Logic
        host = self.host
        sent = 3
        received = 0
        total_latency = 0.0

        for _ in range(sent):
            try:
                # ping3.ping returns seconds, None on timeout, False on error
                res = ping3.ping(host, timeout=1.0)
                if res is not None and res is not False:
                    received += 1
                    total_latency += res * 1000.0  # Convert to ms
            except Exception:
                pass
            time.sleep(0.05)

        packet_loss = ((sent - received) / sent) * 100.0
        avg_latency = (total_latency / received) if received > 0 else 0.0

        if received > 0:
            return {
                "reachable": True,
                "latency": round(avg_latency, 2),
                "packet_loss": round(packet_loss, 2),
                "state": "UP" if packet_loss < 50.0 else "DEGRADED"
            }

        # ICMP failed completely. Check if SSH Port 22 is reachable (Firewall bypass)
        is_ssh_listening = self._check_tcp_port(host, 22, timeout=1.5)
        if is_ssh_listening:
            # Device is responding to SSH, therefore it is UP but in a DEGRADED state due to ICMP loss
            return {
                "reachable": True,
                "latency": 25.0,  # Default fallback latency
                "packet_loss": 100.0,
                "state": "DEGRADED"
            }

        return {
            "reachable": False,
            "latency": 0.0,
            "packet_loss": 100.0,
            "state": "DOWN"
        }

    def get_metrics(self) -> dict:
        """
        Retrieves CPU and RAM utilization. 
        """
        if ENVIRONMENT == "demo":
            import random
            # Return randomized realistic metrics for demo mode
            # Let's tie memory usage to be somewhat stable and CPU to be spikey
            return {
                "cpu_utilization": round(random.uniform(5.0, 45.0), 2),
                "memory_utilization": round(random.uniform(35.0, 60.0), 2)
            }

        # Real SSH polling logic
        device_params = {
            "device_type": "cisco_ios",
            "host": self.host,
            "username": self.username,
            "password": self.password,
            "secret": self.secret,
            "timeout": 10
        }
        
        try:
            net_connect = ConnectHandler(**device_params)
            net_connect.enable()
            
            # Fetch CPU metrics
            cpu_output = net_connect.send_command("show processes cpu")
            cpu_util = self._parse_cisco_cpu(cpu_output)
            
            # Fetch Memory metrics
            mem_output = net_connect.send_command("show memory statistics")
            mem_util = self._parse_cisco_mem(mem_output)
            
            net_connect.disconnect()
            
            return {
                "cpu_utilization": cpu_util,
                "memory_utilization": mem_util
            }
        except Exception as e:
            print(f"[METRIC ERROR] Failed to fetch metrics via SSH for {self.host}: {e}")
            # Fallback to zero or last known metrics if SSH fails
            return {
                "cpu_utilization": 0.0,
                "memory_utilization": 0.0
            }

    def backup_config(self) -> str:
        """
        Pulls running-config over SSH using Netmiko.
        """
        if ENVIRONMENT == "demo":
            # Return a simulated Cisco config
            time.sleep(1.5)  # Simulate backup time
            return f"""!
! Last configuration change at 15:42:10 UTC Fri Jun 5 2026 by admin
version 15.2
service timestamps debug datetime msec
service timestamps log datetime msec
hostname Switch_{self.host.replace('.', '_')}
!
boot-start-marker
boot-end-marker
!
username br_bina privilege 15 secret 5 $1$mERr$hx5sgh7.4S..
!
interface FastEthernet0/1
 switchport mode access
 switchport access vlan 10
 spanning-tree portfast
!
interface Vlan1
 ip address {self.host} 255.255.255.0
!
line con 0
line vty 0 4
 login local
 transport input ssh
!
end
"""

        # Real SSH backup logic
        device_params = {
            "device_type": "cisco_ios",
            "host": self.host,
            "username": self.username,
            "password": self.password,
            "secret": self.secret,
            "timeout": 15
        }
        
        net_connect = ConnectHandler(**device_params)
        if self.secret:
            net_connect.enable()
            
        running_config = net_connect.send_command("show running-config")
        net_connect.disconnect()
        return running_config

    def _check_tcp_port(self, host: str, port: int, timeout: float = 1.0) -> bool:
        """Helper to check if a TCP port is open."""
        try:
            with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
                s.settimeout(timeout)
                s.connect((host, port))
                return True
        except Exception:
            return False

    def _parse_cisco_cpu(self, output: str) -> float:
        """
        Parses 'show processes cpu' output.
        Example line: 'CPU utilization for five seconds: 8%/1%; one minute: 5%; five minutes: 4%'
        """
        try:
            for line in output.splitlines():
                if "CPU utilization" in line:
                    parts = line.split("one minute:")
                    if len(parts) > 1:
                        # Extract the percentage string
                        percent_str = parts[1].split(";")[0].strip().replace("%", "")
                        return float(percent_str)
        except Exception:
            pass
        return 0.0

    def _parse_cisco_mem(self, output: str) -> float:
        """
        Parses 'show memory statistics' output.
        Example:
                    Head    Total(b)     Used(b)     Free(b)   Lowest(b)  Largest(b)
        Processor   3E38E0   124700000    48200000    76500000    74200000    72300000
        """
        try:
            for line in output.splitlines():
                if "Processor" in line or "System" in line:
                    parts = line.split()
                    if len(parts) >= 5:
                        total = float(parts[2])
                        used = float(parts[3])
                        if total > 0:
                            return round((used / total) * 100.0, 2)
        except Exception:
            pass
        return 0.0
