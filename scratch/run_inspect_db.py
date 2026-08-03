import paramiko

HOST = "168.144.121.95"
USER = "root"
PASS = "InuruM@2612i"

client = paramiko.SSHClient()
client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
client.connect(HOST, username=USER, password=PASS, timeout=15)

sftp = client.open_sftp()
sftp.put(
    '/home/devashish/Inurum Flutter Project/Sikshalaya/scratch/inspect_db.js',
    '/var/www/shikshalaya-server/inspect_db.js'
)
sftp.close()

stdin, stdout, stderr = client.exec_command("cd /var/www/shikshalaya-server && node inspect_db.js")
print("=== STDOUT ===")
print(stdout.read().decode())
print("=== STDERR ===")
print(stderr.read().decode())

client.exec_command("rm /var/www/shikshalaya-server/inspect_db.js")
client.close()
