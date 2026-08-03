import paramiko

client = paramiko.SSHClient()
client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
client.connect("168.144.121.95", username="root", password="InuruM@2612i", timeout=10)

cmd = 'mysql -u shikshalaya -pSikshDb@2025 shikshalaya -e "SELECT COUNT(*) as count FROM students WHERE isActive = 1" --batch --html'
stdin, stdout, stderr = client.exec_command(cmd)

out = stdout.read().decode('utf-8')
err = stderr.read().decode('utf-8')

print("STDOUT:")
print(repr(out))
print("STDERR:")
print(repr(err))

client.close()
