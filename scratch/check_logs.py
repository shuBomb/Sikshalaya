import paramiko

HOST = "168.144.121.95"
USER = "root"
PASS = "InuruM@2612i"

client = paramiko.SSHClient()
client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
client.connect(HOST, username=USER, password=PASS, timeout=15)

# Get PM2 error logs with --no-daemon
stdin, stdout, stderr = client.exec_command("pm2 logs shikshalaya-api --err --lines 50 --no-daemon")
print("=== PM2 ERROR LOGS ===")
print(stdout.read().decode())

# Get PM2 stdout logs with --no-daemon
stdin, stdout, stderr = client.exec_command("pm2 logs shikshalaya-api --out --lines 50 --no-daemon")
print("=== PM2 OUT LOGS ===")
print(stdout.read().decode())

client.close()
