import paramiko

def main():
    try:
        client = paramiko.SSHClient()
        client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
        client.connect('168.144.121.95', username='root', password='InuruM@2612i', timeout=15)
        
        sql = "SELECT id, title, audience, priority, isActive, createdAt FROM notices ORDER BY id DESC LIMIT 5;"
        cmd = f'mysql -u shikshalaya -pSikshDb@2025 shikshalaya -e "{sql}"'
        
        stdin, stdout, stderr = client.exec_command(cmd)
        print("STDOUT:")
        print(stdout.read().decode('utf-8'))
        client.close()
    except Exception as e:
        print("Error:", e)

if __name__ == "__main__":
    main()
