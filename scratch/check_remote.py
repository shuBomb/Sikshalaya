import paramiko
import sys

HOST = "168.144.121.95"
USER = "root"
PASS = "InuruM@2612i"

if len(sys.argv) < 2:
    print("Usage: check_remote.py <command>")
    sys.exit(1)

cmd = sys.argv[1]

client = paramiko.SSHClient()
client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
client.connect(HOST, username=USER, password=PASS, timeout=15)

stdin, stdout, stderr = client.exec_command(cmd)
print(stdout.read().decode('utf-8'))
print(stderr.read().decode('utf-8'))

client.close()
