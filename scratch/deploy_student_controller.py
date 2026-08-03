import paramiko

HOST = '168.144.121.95'
USER = 'root'
PASS = 'InuruM@2612i'

ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
try:
    ssh.connect(HOST, username=USER, password=PASS)
    sftp = ssh.open_sftp()
    
    # 1. Upload studentController.js
    sftp.put(
        '/home/devashish/Inurum Flutter Project/Sikshalaya/server/controllers/studentController.js',
        '/var/www/shikshalaya-server/controllers/studentController.js'
    )
    print('Uploaded studentController.js successfully!')
    
    # 2. Upload repairGuardianFields.js
    sftp.put(
        '/home/devashish/Inurum Flutter Project/Sikshalaya/server/scripts/repairGuardianFields.js',
        '/var/www/shikshalaya-server/scripts/repairGuardianFields.js'
    )
    print('Uploaded repairGuardianFields.js successfully!')
    sftp.close()
    
    # 3. Execute the database repair script on production VPS
    print('Running database repair script on VPS...')
    stdin, stdout, stderr = ssh.exec_command('node /var/www/shikshalaya-server/scripts/repairGuardianFields.js')
    print('STDOUT:')
    print(stdout.read().decode('utf-8', errors='replace'))
    print('STDERR:')
    print(stderr.read().decode('utf-8', errors='replace'))
    
    # 4. Restart PM2 backend process
    print('Restarting PM2 backend application...')
    stdin, stdout, stderr = ssh.exec_command('pm2 restart shikshalaya-api && sleep 2 && pm2 show shikshalaya-api | grep status')
    print(stdout.read().decode('utf-8', errors='replace'))
    
    ssh.close()
    print('Done')
except Exception as e:
    print(e)
