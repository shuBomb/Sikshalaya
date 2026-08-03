import paramiko
import os
import tarfile
import io
import subprocess

HOST = '168.144.121.95'
USER = 'root'
PASS = 'InuruM@2612i'

LOCAL_DIR = '/home/devashish/Inurum Flutter Project/Sikshalaya'
REMOTE_SERVER_DIR = '/var/www/shikshalaya-server'
REMOTE_FRONT_DIR = '/var/www/shikshalaya-frontend'

def upload_dir_as_tar(sftp, local_dir, remote_tar):
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w:gz") as tar:
        tar.add(local_dir, arcname=".")
    buf.seek(0)
    sftp.putfo(buf, remote_tar)

def main():
    print("📦 Building frontend locally...")
    try:
        subprocess.run(["npm", "run", "build"], cwd=LOCAL_DIR, check=True)
        print("✓ Frontend built successfully.")
    except Exception as e:
        print("❌ Frontend build failed:", e)
        return

    print("🚀 Connecting to production VPS...")
    client = paramiko.SSHClient()
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    client.connect(HOST, username=USER, password=PASS, timeout=30)
    sftp = client.open_sftp()

    # Make sure directories exist
    client.exec_command(f"mkdir -p {REMOTE_SERVER_DIR}/migrations {REMOTE_SERVER_DIR}/models {REMOTE_SERVER_DIR}/services {REMOTE_SERVER_DIR}/controllers {REMOTE_SERVER_DIR}/routes {REMOTE_SERVER_DIR}/middleware")

    print("\n📁 Uploading backend file updates...")
    
    files_to_upload = [
        ('server/migrations/sprint6_up.sql', 'migrations/sprint6_up.sql'),
        ('server/migrations/sprint6_down.sql', 'migrations/sprint6_down.sql'),
        ('server/migrations/run_migration.js', 'migrations/run_migration.js'),
        ('server/models/VerificationToken.js', 'models/VerificationToken.js'),
        ('server/models/User.js', 'models/User.js'),
        ('server/models/index.js', 'models/index.js'),
        ('server/middleware/auth.js', 'middleware/auth.js'),
        ('server/services/emailService.js', 'services/emailService.js'),
        ('server/services/parentNotificationService.js', 'services/parentNotificationService.js'),
        ('server/controllers/authController.js', 'controllers/authController.js'),
        ('server/controllers/reportCardController.js', 'controllers/reportCardController.js'),
        ('server/routes/auth.js', 'routes/auth.js'),
    ]

    for local_rel, remote_rel in files_to_upload:
        sftp.put(
            os.path.join(LOCAL_DIR, local_rel),
            os.path.join(REMOTE_SERVER_DIR, remote_rel)
        )
        print(f"  ✓ Uploaded {local_rel}")

    print("\n⚡ Running Database Migration on VPS...")
    stdin, stdout, stderr = client.exec_command(
        f"cd {REMOTE_SERVER_DIR} && node migrations/run_migration.js --sprint=6"
    )
    out = stdout.read().decode('utf-8', errors='replace').strip()
    err = stderr.read().decode('utf-8', errors='replace').strip()
    if out: print("    STDOUT:\n", out)
    if err: print("    STDERR:\n", err)

    print("\n📦 Uploading frontend build dist...")
    tmp_tar = "/tmp/deploy_dist.tar.gz"
    upload_dir_as_tar(sftp, f"{LOCAL_DIR}/dist", tmp_tar)
    
    print("  ✓ Extracting dist on VPS...")
    _, stdout, stderr = client.exec_command(
        f"rm -rf {REMOTE_FRONT_DIR} && mkdir -p {REMOTE_FRONT_DIR} && tar -xzf {tmp_tar} -C {REMOTE_FRONT_DIR} && rm {tmp_tar}"
    )
    out = stdout.read().decode('utf-8', errors='replace').strip()
    err = stderr.read().decode('utf-8', errors='replace').strip()
    if out: print("    STDOUT:", out)
    if err: print("    STDERR:", err)

    print("\n🔄 Restarting PM2 process 'shikshalaya-api' on VPS...")
    _, stdout, stderr = client.exec_command(
        'pm2 restart shikshalaya-api && sleep 2 && pm2 show shikshalaya-api'
    )
    pm2_out = stdout.read().decode('utf-8', errors='replace').strip()
    print("PM2 Status Output:")
    for line in pm2_out.split('\n'):
        if 'status' in line or 'name' in line or 'online' in line or 'error' in line:
            print("  ", line)

    sftp.close()
    client.close()
    print("\n🎉 Sprint 6 Deployment completed successfully!")

if __name__ == '__main__':
    main()
