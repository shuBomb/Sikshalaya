import paramiko

HOST = '168.144.121.95'
USER = 'root'
PASS = 'InuruM@2612i'

ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
try:
    ssh.connect(HOST, username=USER, password=PASS)
    sftp = ssh.open_sftp()
    
    sftp.put(
        '/home/devashish/Inurum Flutter Project/Sikshalaya/server/controllers/parentDashboardController.js',
        '/var/www/shikshalaya-server/controllers/parentDashboardController.js'
    )
    print('Uploaded parentDashboardController.js successfully!')
    sftp.close()
    
    stdin, stdout, stderr = ssh.exec_command('pm2 restart shikshalaya-api && sleep 2 && pm2 show shikshalaya-api | grep status')
    print(stdout.read().decode('utf-8', errors='replace'))
    ssh.close()
    print('Done')
except Exception as e:
    print(e)
