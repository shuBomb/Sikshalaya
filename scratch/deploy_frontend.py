import paramiko
import os
import tarfile
import io

HOST = "168.144.121.95"
USER = "root"
PASS = "InuruM@2612i"
LOCAL_DIST_DIR = "/home/devashish/Inurum Flutter Project/Sikshalaya/dist"
REMOTE_FRONT_DIR = "/var/www/shikshalaya-frontend"

def upload_dir_as_tar(sftp, local_dir, remote_tar):
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w:gz") as tar:
        tar.add(local_dir, arcname=".")
    buf.seek(0)
    sftp.putfo(buf, remote_tar)

def main():
    print("Connecting to VPS...")
    client = paramiko.SSHClient()
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    client.connect(HOST, username=USER, password=PASS, timeout=15)
    sftp = client.open_sftp()
    
    print("Uploading frontend dist...")
    tmp = "/tmp/deploy_dist.tar.gz"
    upload_dir_as_tar(sftp, LOCAL_DIST_DIR, tmp)
    
    print("Extracting dist on VPS...")
    # Clear old frontend and extract the new one
    _, stdout, stderr = client.exec_command(
        f"rm -rf {REMOTE_FRONT_DIR} && mkdir -p {REMOTE_FRONT_DIR} && tar -xzf {tmp} -C {REMOTE_FRONT_DIR} && rm {tmp}"
    )
    out = stdout.read().decode('utf-8', errors='replace').strip()
    err = stderr.read().decode('utf-8', errors='replace').strip()
    if out: print("Stdout:", out)
    if err: print("Stderr:", err)
    
    sftp.close()
    client.close()
    print("Frontend deployment COMPLETE!")

if __name__ == "__main__":
    main()
