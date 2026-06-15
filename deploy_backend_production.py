#!/usr/bin/env python3
import paramiko
import os
import tarfile
import io
import time
import urllib.request
import json

HOST = "168.144.121.95"
USER = "root"
PASS = "InuruM@2612i"
LOCAL_SERVER_DIR = "/home/devashish/Inurum Flutter Project/Sikshalaya/server"
REMOTE_SERVER_DIR = "/var/www/shikshalaya-server"

def ssh_cmd(client, cmd):
    stdin, stdout, stderr = client.exec_command(cmd)
    out = stdout.read().decode('utf-8', errors='replace').strip()
    err = stderr.read().decode('utf-8', errors='replace').strip()
    return out, err

def main():
    print("==================================================")
    print(" Sikshalaya Backend -- Production Deploy (Phase 3.6)")
    print("==================================================")

    # 1. Packaging local server directory
    print("\n[1/5] Packaging server files locally...")
    local_tar_path = "/tmp/server_deploy.tar.gz"
    if os.path.exists(local_tar_path):
        os.remove(local_tar_path)

    with tarfile.open(local_tar_path, "w:gz") as tar:
        # Walk server directory and add files, excluding node_modules, .env, public/uploads, dev.sqlite
        for root, dirs, files in os.walk(LOCAL_SERVER_DIR):
            # Exclude folders
            dirs[:] = [d for d in dirs if d not in ["node_modules", "public"]]
            
            for file in files:
                if file in [".env", "dev.sqlite"]:
                    continue
                full_path = os.path.join(root, file)
                rel_path = os.path.relpath(full_path, LOCAL_SERVER_DIR)
                tar.add(full_path, arcname=rel_path)

    print(f"      Created package: {local_tar_path} ({os.path.getsize(local_tar_path)} bytes)")

    # 2. Connecting to remote server
    print(f"\n[2/5] Connecting to remote server at {HOST}...")
    client = paramiko.SSHClient()
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    client.connect(HOST, username=USER, password=PASS, timeout=15)
    sftp = client.open_sftp()
    print("      SSH/SFTP connection established")

    # 3. Uploading package
    print("\n[3/5] Uploading package to server...")
    remote_tar_path = "/tmp/server_deploy.tar.gz"
    sftp.put(local_tar_path, remote_tar_path)
    print("      Package uploaded successfully")

    # 4. Extracting package and installing dependencies
    print("\n[4/5] Extracting files and installing dependencies on remote server...")
    # Extract to target directory
    extract_cmd = f"tar -xzf {remote_tar_path} -C {REMOTE_SERVER_DIR}"
    out, err = ssh_cmd(client, extract_cmd)
    if err:
        print("      Extract warning/error:", err)
    else:
        print("      Package extracted successfully")

    # Clean up remote tarball
    ssh_cmd(client, f"rm {remote_tar_path}")

    # Install dependencies
    print("      Running npm install --production on server...")
    npm_cmd = f"cd {REMOTE_SERVER_DIR} && npm install --production"
    out, err = ssh_cmd(client, npm_cmd)
    if out:
        print(f"      npm output: {out}")
    if err:
        print(f"      npm error: {err}")

    # 5. Restart server via PM2
    print("\n[5/5] Restarting backend API via PM2...")
    pm2_cmd = f"pm2 restart shikshalaya-api"
    out, err = ssh_cmd(client, pm2_cmd)
    if out:
        print(f"      PM2 output: {out}")
    if err:
        print(f"      PM2 error: {err}")

    time.sleep(3)

    # 6. Verify Server Response
    print("\n[Verification] Checking API health status...")
    try:
        # Try a dummy POST request to auth/login to see if server is active and responding
        req = urllib.request.Request(
            f"http://localhost:5000/api/auth/login",
            data=json.dumps({"email": "test@test.com", "password": "wrong"}).encode('utf-8'),
            headers={'Content-Type': 'application/json'}
        )
        try:
            urllib.request.urlopen(req, timeout=10)
        except urllib.request.HTTPError as e:
            # We expect a 401/400/404, which means the server is running and routing
            print(f"      API is responding (HTTP {e.code})")
    except Exception as e:
        print(f"      Health check failed: {e}")

    # Close connections
    sftp.close()
    client.close()

    # Clean up local package
    if os.path.exists(local_tar_path):
        os.remove(local_tar_path)

    print("\n==================================================")
    print(" Deployment COMPLETE!")
    print("==================================================")

if __name__ == "__main__":
    main()
