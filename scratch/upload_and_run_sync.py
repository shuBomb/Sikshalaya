import paramiko
import os

HOST = "168.144.121.95"
USER = "root"
PASS = "InuruM@2612i"

client = paramiko.SSHClient()
client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
client.connect(HOST, username=USER, password=PASS, timeout=15)

sftp = client.open_sftp()
sftp.put("/home/devashish/Inurum Flutter Project/Sikshalaya/scratch/prod_sync.js", "/tmp/prod_sync.js")
sftp.close()

stdin, stdout, stderr = client.exec_command("node /tmp/prod_sync.js")
out = stdout.read().decode('utf-8')
err = stderr.read().decode('utf-8')
print("Stdout:", out)
if err:
    print("Stderr:", err)

# Restart pm2 after sync to resolve any crash loops
client.exec_command("pm2 restart shikshalaya-api")
client.close()
