import paramiko

client = paramiko.SSHClient()
client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
try:
    client.connect("168.144.121.95", username="root", password="InuruM@2612i", timeout=10)
    stdin, stdout, stderr = client.exec_command("file /var/www/shikshalaya-server/public/uploads/profile-images/parent-52-1781527478196.png")
    print(stdout.read().decode())
    print(stderr.read().decode())
    client.close()
except Exception as e:
    print(e)
