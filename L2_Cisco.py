import os
from datetime import datetime
from netmiko import ConnectHandler, NetMikoTimeoutException, NetMikoAuthenticationException

# List of Cisco devices
DEVICES = [
    {
        "device_type": "cisco_ios",
        "host": "10.81.3.1",
        "username": "br_bina",
        "password": "Netw0rk@07580#",
        "secret": "Netw0rk@07580#",
    },
        {
        "device_type": "cisco_ios",
        "host": "10.81.3.2",
        "username": "br_bina",
        "password": "Netw0rk@07580#",
        "secret": "Netw0rk@07580#",
    },
        {
        "device_type": "cisco_ios",
        "host": "10.81.3.3",
        "username": "br_bina",
        "password": "Netw0rk@07580#",
        "secret": "Netw0rk@07580#",
    },
        {
        "device_type": "cisco_ios",
        "host": "10.81.3.4",
        "username": "br_bina",
        "password": "Netw0rk@07580#",
        "secret": "Netw0rk@07580#",
    },
        {
        "device_type": "cisco_ios",
        "host": "10.81.3.5",
        "username": "br_bina",
        "password": "Netw0rk@07580#",
        "secret": "Netw0rk@07580#",
    },
        {
        "device_type": "cisco_ios",
        "host": "10.81.3.6",
        "username": "br_bina",
        "password": "Netw0rk@07580#",
        "secret": "Netw0rk@07580#",
    },
        {
        "device_type": "cisco_ios",
        "host": "10.118.125.4",
        "username": "br_bina",
        "password": "Netw0rk@07580#",
        "secret": "Netw0rk@07580#",
    },
        {
        "device_type": "cisco_ios",
        "host": "10.118.125.10",
        "username": "br_bina",
        "password": "Netw0rk@07580#",
        "secret": "Netw0rk@07580#",
    },
        {
        "device_type": "cisco_ios",
        "host": "10.118.125.100",
        "username": "br_bina",
        "password": "Netw0rk@07580#",
        "secret": "Netw0rk@07580#",
    },
        {
        "device_type": "cisco_ios",
        "host": "10.118.125.101",
        "username": "br_bina",
        "password": "Netw0rk@07580#",
        "secret": "Netw0rk@07580#",
    },
        {
        "device_type": "cisco_ios",
        "host": "10.118.125.102",
        "username": "br_bina",
        "password": "Netw0rk@07580#",
        "secret": "Netw0rk@07580#",
    },
        {
        "device_type": "cisco_ios",
        "host": "10.118.125.11",
        "username": "br_bina",
        "password": "Netw0rk@07580#",
        "secret": "Netw0rk@07580#",
    },
        {
        "device_type": "cisco_ios",
        "host": "10.118.125.122",
        "username": "br_bina",
        "password": "Netw0rk@07580#",
        "secret": "Netw0rk@07580#",
    },
        {
        "device_type": "cisco_ios",
        "host": "10.118.125.133",
        "username": "br_bina",
        "password": "Netw0rk@07580#",
        "secret": "Netw0rk@07580#",
    },
        {
        "device_type": "cisco_ios",
        "host": "10.118.125.134",
        "username": "br_bina",
        "password": "Netw0rk@07580#",
        "secret": "Netw0rk@07580#",
    },
        {
        "device_type": "cisco_ios",
        "host": "10.118.125.165",
        "username": "br_bina",
        "password": "Netw0rk@07580#",
        "secret": "Netw0rk@07580#",
    },
        {
        "device_type": "cisco_ios",
        "host": "10.118.125.174",
        "username": "br_bina",
        "password": "Netw0rk@07580#",
        "secret": "Netw0rk@07580#",
    },
        {
        "device_type": "cisco_ios",
        "host": "10.118.125.208",
        "username": "br_bina",
        "password": "Netw0rk@07580#",
        "secret": "Netw0rk@07580#",
    },
        {
        "device_type": "cisco_ios",
        "host": "10.118.125.40",
        "username": "br_bina",
        "password": "Netw0rk@07580#",
        "secret": "Netw0rk@07580#",
    },
        {
        "device_type": "cisco_ios",
        "host": "10.118.125.237",
        "username": "br_bina",
        "password": "Netw0rk@07580#",
        "secret": "Netw0rk@07580#",
    },
        {
        "device_type": "cisco_ios",
        "host": "10.118.125.250",
        "username": "br_bina",
        "password": "Netw0rk@07580#",
        "secret": "Netw0rk@07580#",
    },
        {
        "device_type": "cisco_ios",
        "host": "10.118.125.251",
        "username": "br_bina",
        "password": "Netw0rk@07580#",
        "secret": "Netw0rk@07580#",
    },
        {
        "device_type": "cisco_ios",
        "host": "10.118.56.19",
        "username": "br_bina",
        "password": "Netw0rk@07580#",
        "secret": "Netw0rk@07580#",
    },
        {
        "device_type": "cisco_ios",
        "host": "10.118.125.120",
        "username": "br_bina",
        "password": "Netw0rk@07580#",
        "secret": "Netw0rk@07580#",
    },
        {
        "device_type": "cisco_ios",
        "host": "10.118.56.20",
        "username": "br_bina",
        "password": "Netw0rk@07580#",
        "secret": "Netw0rk@07580#",
    },
        {
        "device_type": "cisco_ios",
        "host": "10.118.125.246",
        "username": "br_bina",
        "password": "Netw0rk@07580#",
        "secret": "Netw0rk@07580#",
    },
        {
        "device_type": "cisco_ios",
        "host": "10.118.125.247",
        "username": "br_bina",
        "password": "Netw0rk@07580#",
        "secret": "Netw0rk@07580#",
    },
        {
        "device_type": "cisco_ios",
        "host": "10.118.125.231",
        "username": "br_bina",
        "password": "Netw0rk@07580#",
        "secret": "Netw0rk@07580#",
    },
        {
        "device_type": "cisco_ios",
        "host": "10.118.125.155",
        "username": "br_bina",
        "password": "Netw0rk@07580#",
        "secret": "Netw0rk@07580#",
    },
        {
        "device_type": "cisco_ios",
        "host": "10.118.125.149",
        "username": "br_bina",
        "password": "Netw0rk@07580#",
        "secret": "Netw0rk@07580#",
    },
        {
        "device_type": "cisco_ios",
        "host": "10.118.125.252",
        "username": "br_bina",
        "password": "Netw0rk@07580#",
        "secret": "Netw0rk@07580#",
    },
        {
        "device_type": "cisco_ios",
        "host": "10.118.125.230",
        "username": "br_bina",
        "password": "Netw0rk@07580#",
        "secret": "Netw0rk@07580#",
    },
        {
        "device_type": "cisco_ios",
        "host": "10.118.125.140",
        "username": "br_bina",
        "password": "Netw0rk@07580#",
        "secret": "Netw0rk@07580#",
    },
        {
        "device_type": "cisco_ios",
        "host": "10.118.125.124",
        "username": "br_bina",
        "password": "Netw0rk@07580#",
        "secret": "Netw0rk@07580#",
    },
        {
        "device_type": "cisco_ios",
        "host": "10.118.125.125",
        "username": "br_bina",
        "password": "Netw0rk@07580#",
        "secret": "Netw0rk@07580#",
    },
        {
        "device_type": "cisco_ios",
        "host": "10.118.125.123",
        "username": "br_bina",
        "password": "Netw0rk@07580#",
        "secret": "Netw0rk@07580#",
    },
]

# Output directory
OUTPUT_DIR = r"F:\Backup\L2"


def backup_cisco_config(device):
    """Backup running configuration of a single Cisco device"""

    host = device["host"]

    try:
        print(f"[INFO] Connecting to {host}...")
        connection = ConnectHandler(**device)
        connection.enable()

        print(f"[INFO] Fetching running configuration from {host}...")
        running_config = connection.send_command("show running-config")

        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        filename = os.path.join(
            OUTPUT_DIR, f"{host}_running_config_{timestamp}.txt"
        )

        with open(filename, "w", encoding="utf-8") as file:
            file.write(running_config)

        print(f"[SUCCESS] Backup saved: {filename}")

        connection.disconnect()

    except NetMikoTimeoutException:
        print(f"[ERROR] Connection to {host} timed out.")
    except NetMikoAuthenticationException:
        print(f"[ERROR] Authentication failed for {host}.")
    except Exception as e:
        print(f"[ERROR] {host}: {e}")


if __name__ == "__main__":
    os.makedirs(OUTPUT_DIR, exist_ok=True)

    for device in DEVICES:
        backup_cisco_config(device)
