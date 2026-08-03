import paramiko
import os
import tarfile
import io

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
    print("🚀 Connecting to production VPS...")
    client = paramiko.SSHClient()
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    client.connect(HOST, username=USER, password=PASS, timeout=20)
    sftp = client.open_sftp()

    print("\n📁 Uploading backend file updates...")
    
    # 1. deleteValidationService.js
    sftp.put(
        f'{LOCAL_DIR}/server/services/deleteValidationService.js',
        f'{REMOTE_SERVER_DIR}/services/deleteValidationService.js'
    )
    print("  ✓ Uploaded services/deleteValidationService.js")

    # 2. studentProvisioningService.js
    sftp.put(
        f'{LOCAL_DIR}/server/services/studentProvisioningService.js',
        f'{REMOTE_SERVER_DIR}/services/studentProvisioningService.js'
    )
    print("  ✓ Uploaded services/studentProvisioningService.js")

    # 3. studentController.js
    sftp.put(
        f'{LOCAL_DIR}/server/controllers/studentController.js',
        f'{REMOTE_SERVER_DIR}/controllers/studentController.js'
    )
    print("  ✓ Uploaded controllers/studentController.js")

    # 4. teacherController.js
    sftp.put(
        f'{LOCAL_DIR}/server/controllers/teacherController.js',
        f'{REMOTE_SERVER_DIR}/controllers/teacherController.js'
    )
    print("  ✓ Uploaded controllers/teacherController.js")

    # 5. schoolController.js
    sftp.put(
        f'{LOCAL_DIR}/server/controllers/schoolController.js',
        f'{REMOTE_SERVER_DIR}/controllers/schoolController.js'
    )
    print("  ✓ Uploaded controllers/schoolController.js")

    # 6. routes/classes.js
    sftp.put(
        f'{LOCAL_DIR}/server/routes/classes.js',
        f'{REMOTE_SERVER_DIR}/routes/classes.js'
    )
    print("  ✓ Uploaded routes/classes.js")

    # 7. routes/students.js
    sftp.put(
        f'{LOCAL_DIR}/server/routes/students.js',
        f'{REMOTE_SERVER_DIR}/routes/students.js'
    )
    print("  ✓ Uploaded routes/students.js")

    # 8. routes/teachers.js
    sftp.put(
        f'{LOCAL_DIR}/server/routes/teachers.js',
        f'{REMOTE_SERVER_DIR}/routes/teachers.js'
    )
    print("  ✓ Uploaded routes/teachers.js")

    # 8.1 models/User.js
    sftp.put(
        f'{LOCAL_DIR}/server/models/User.js',
        f'{REMOTE_SERVER_DIR}/models/User.js'
    )
    print("  ✓ Uploaded models/User.js")

    # 8.2 config/db.js
    sftp.put(
        f'{LOCAL_DIR}/server/config/db.js',
        f'{REMOTE_SERVER_DIR}/config/db.js'
    )
    print("  ✓ Uploaded config/db.js")

    # 8.3 middleware/auth.js
    sftp.put(
        f'{LOCAL_DIR}/server/middleware/auth.js',
        f'{REMOTE_SERVER_DIR}/middleware/auth.js'
    )
    print("  ✓ Uploaded middleware/auth.js")

    # 8.4 controllers/authController.js
    sftp.put(
        f'{LOCAL_DIR}/server/controllers/authController.js',
        f'{REMOTE_SERVER_DIR}/controllers/authController.js'
    )
    print("  ✓ Uploaded controllers/authController.js")

    # 8.5 controllers/parentAuthController.js
    sftp.put(
        f'{LOCAL_DIR}/server/controllers/parentAuthController.js',
        f'{REMOTE_SERVER_DIR}/controllers/parentAuthController.js'
    )
    print("  ✓ Uploaded controllers/parentAuthController.js")

    # 8.6 routes/users.js
    sftp.put(
        f'{LOCAL_DIR}/server/routes/users.js',
        f'{REMOTE_SERVER_DIR}/routes/users.js'
    )
    print("  ✓ Uploaded routes/users.js")

    # 9. scratch/validate_production.cjs
    sftp.put(
        f'{LOCAL_DIR}/scratch/validate_production.cjs',
        '/root/validate_production.cjs'
    )
    print("  ✓ Uploaded scratch/validate_production.cjs to /root/validate_production.cjs")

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
    print("\n🎉 Deployment completed successfully!")

if __name__ == '__main__':
    main()
