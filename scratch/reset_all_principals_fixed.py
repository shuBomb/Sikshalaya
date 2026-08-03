import paramiko

def main():
    try:
        client = paramiko.SSHClient()
        client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
        client.connect('168.144.121.95', username='root', password='InuruM@2612i', timeout=15)
        
        # Hash for 'Principal@123'
        pwd_hash = "$2a$12$NMqtYksGRcCwBpJAcJyP5O6FtTsLeZPg.A99MGa/9jLIfmpay..GG"
        
        # Escape $ for shell
        escaped_hash = pwd_hash.replace("$", "\\$")
        
        sql = f"UPDATE users SET password = '{escaped_hash}' WHERE role = 'principal';"
        cmd_mysql = f'mysql -u shikshalaya -pSikshDb@2025 shikshalaya -e "{sql}"'
        
        print("Running command:", cmd_mysql)
        stdin, stdout, stderr = client.exec_command(cmd_mysql)
        print("MySQL Output:", stdout.read().decode('utf-8'))
        print("MySQL Error:", stderr.read().decode('utf-8'))
        
        client.close()
        print("All principal passwords updated successfully!")
    except Exception as e:
        print("Error:", e)

if __name__ == "__main__":
    main()
