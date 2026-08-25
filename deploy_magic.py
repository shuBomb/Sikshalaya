import os
import tarfile
import paramiko
import time
import sys

HOST = "168.144.121.95"
USER = "root"
PASS = "InuruM@2612i"

BASE_DIR = r"c:\flutter_projects\Sikshalaya"
LOCAL_SERVER_DIR = os.path.join(BASE_DIR, "server")
LOCAL_DIST_DIR = os.path.join(BASE_DIR, "dist")

REMOTE_SERVER_DIR = "/var/www/shikshalaya-server"
REMOTE_FRONT_DIR = "/var/www/shikshalaya-frontend"

def ssh_cmd(client, cmd):
    print(f"Running: {cmd}")
    stdin, stdout, stderr = client.exec_command(cmd)
    out = stdout.read().decode('utf-8', errors='replace').strip()
    err = stderr.read().decode('utf-8', errors='replace').strip()
    if out: print("OUT:", out)
    if err: print("ERR:", err)
    return out, err

def make_tarfile(output_filename, source_dir, exclude_dirs=None):
    if exclude_dirs is None: exclude_dirs = []
    print(f"Creating tarball {output_filename} from {source_dir}...")
    with tarfile.open(output_filename, "w:gz") as tar:
        for root, dirs, files in os.walk(source_dir):
            dirs[:] = [d for d in dirs if d not in exclude_dirs]
            for file in files:
                if file in [".env", "dev.sqlite"]:
                    continue
                full_path = os.path.join(root, file)
                rel_path = os.path.relpath(full_path, source_dir)
                tar.add(full_path, arcname=rel_path)

def main():
    print("Starting Magic Deployment...")
    
    # 1. Package Server
    server_tar = "server_deploy.tar.gz"
    make_tarfile(server_tar, LOCAL_SERVER_DIR, exclude_dirs=["node_modules", "public"])
    
    # 2. Package Frontend
    dist_tar = "dist_deploy.tar.gz"
    make_tarfile(dist_tar, LOCAL_DIST_DIR)
    
    # 3. Connect via SSH
    print(f"Connecting to {HOST}...")
    client = paramiko.SSHClient()
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    client.connect(HOST, username=USER, password=PASS, timeout=15)
    sftp = client.open_sftp()
    
    # 4. Upload
    print("Uploading backend...")
    sftp.put(server_tar, f"/tmp/{server_tar}")
    print("Uploading frontend...")
    sftp.put(dist_tar, f"/tmp/{dist_tar}")
    
    # 5. Extract Backend
    print("Extracting backend...")
    ssh_cmd(client, f"tar -xzf /tmp/{server_tar} -C {REMOTE_SERVER_DIR}")
    ssh_cmd(client, f"cd {REMOTE_SERVER_DIR} && npm install --production")
    
    # 6. Extract Frontend
    print("Extracting frontend...")
    ssh_cmd(client, f"rm -rf {REMOTE_FRONT_DIR}/*")
    ssh_cmd(client, f"tar -xzf /tmp/{dist_tar} -C {REMOTE_FRONT_DIR}")
    
    # 7. Restart Backend
    print("Restarting API...")
    ssh_cmd(client, "pm2 restart shikshalaya-api")
    
    # 8. Clean up
    ssh_cmd(client, f"rm /tmp/{server_tar} /tmp/{dist_tar}")
    sftp.close()
    client.close()
    
    os.remove(server_tar)
    os.remove(dist_tar)
    
    print("DEPLOYMENT SUCCESSFUL!")

if __name__ == "__main__":
    main()
