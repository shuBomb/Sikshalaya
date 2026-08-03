import paramiko
import os

HOST = "168.144.121.95"
USER = "root"
PASS = "InuruM@2612i"
REMOTE_ENV_PATH = "/var/www/shikshalaya-server/.env"
LOCAL_ENV_PATH = "/home/devashish/Inurum Flutter Project/Sikshalaya/server/.env"

def main():
    # Read local Firebase variables
    firebase_vars = {}
    with open(LOCAL_ENV_PATH, "r") as f:
        for line in f:
            if line.startswith("FIREBASE_"):
                key, val = line.split("=", 1)
                firebase_vars[key.strip()] = val.strip()

    if not firebase_vars:
        print("Error: No FIREBASE_ variables found in local .env")
        return

    print("Connecting to remote server...")
    client = paramiko.SSHClient()
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    client.connect(HOST, username=USER, password=PASS, timeout=15)
    sftp = client.open_sftp()

    # Read remote .env
    print("Reading remote .env...")
    with sftp.open(REMOTE_ENV_PATH, "r") as f:
        remote_lines = f.readlines()

    # Filter out existing FIREBASE_ lines to prevent duplicates
    new_lines = []
    for line in remote_lines:
        if not line.startswith("FIREBASE_"):
            new_lines.append(line)

    # Append new FIREBASE_ lines
    for key, val in firebase_vars.items():
        new_lines.append(f"{key}={val}\n")

    # Write back to remote .env
    print("Writing updated .env back to remote server...")
    with sftp.open(REMOTE_ENV_PATH, "w") as f:
        f.writelines(new_lines)

    print("Success! Remote .env updated with Firebase credentials.")
    sftp.close()
    client.close()

if __name__ == "__main__":
    main()
