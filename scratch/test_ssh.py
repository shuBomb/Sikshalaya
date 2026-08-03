import paramiko
import sys

def main():
    try:
        client = paramiko.SSHClient()
        client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
        print("Connecting...")
        client.connect('168.144.121.95', username='root', password='InuruM@2612i', timeout=15)
        print("Connected.")
        
        # Test command
        stdin, stdout, stderr = client.exec_command('head -n 20 /var/www/shikshalaya-server/controllers/noticeController.js')
        print("--- STDOUT ---")
        print(stdout.read().decode('utf-8'))
        print("--- STDERR ---")
        print(stderr.read().decode('utf-8'))
        
        client.close()
    except Exception as e:
        print("Error:", e)

if __name__ == "__main__":
    main()
