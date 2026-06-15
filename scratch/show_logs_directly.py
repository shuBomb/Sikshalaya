import paramiko

HOST = "168.144.121.95"
USER = "root"
PASS = "InuruM@2612i"

client = paramiko.SSHClient()
client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
client.connect(HOST, username=USER, password=PASS, timeout=15)

# Get show info
stdin, stdout, stderr = client.exec_command("pm2 show shikshalaya-api")
out = stdout.read().decode()
print("=== PM2 SHOW ===")
print(out)

# Find log paths
import re
err_log = re.search(r"error log path\s+│\s+(\S+)", out)
out_log = re.search(r"out log path\s+│\s+(\S+)", out)

if err_log:
    path = err_log.group(1)
    print(f"=== ERROR LOG PATH: {path} ===")
    stdin, stdout, stderr = client.exec_command(f"tail -n 100 {path}")
    print(stdout.read().decode())

if out_log:
    path = out_log.group(1)
    print(f"=== OUT LOG PATH: {path} ===")
    stdin, stdout, stderr = client.exec_command(f"tail -n 100 {path}")
    print(stdout.read().decode())

client.close()
