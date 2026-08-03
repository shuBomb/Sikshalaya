import paramiko

def main():
    try:
        client = paramiko.SSHClient()
        client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
        client.connect('168.144.121.95', username='root', password='InuruM@2612i', timeout=15)
        
        stdin, stdout, stderr = client.exec_command('cat /var/www/shikshalaya-server/controllers/noticeController.js')
        content = stdout.read().decode('utf-8')
        print(content)
        
        client.close()
    except Exception as e:
        print("Error:", e)

if __name__ == "__main__":
    main()
