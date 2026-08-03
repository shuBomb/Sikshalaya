import paramiko

def main():
    try:
        client = paramiko.SSHClient()
        client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
        client.connect('168.144.121.95', username='root', password='InuruM@2612i', timeout=15)
        
        # Generate hash on remote server using its node/bcryptjs for '123456'
        cmd_hash = "node -e \"const bcrypt = require('/var/www/shikshalaya-server/node_modules/bcryptjs'); console.log(bcrypt.hashSync('123456', 12))\""
        stdin, stdout, stderr = client.exec_command(cmd_hash)
        pwd_hash = stdout.read().decode('utf-8').strip()
        
        if not pwd_hash:
            print("Hash generation failed!")
            client.close()
            return
            
        print("Generated Hash:", pwd_hash)
        
        # Escape $ for shell
        escaped_hash = pwd_hash.replace("$", "\\$")
        
        # Update user password in MySQL
        sql = f"UPDATE users SET password = '{escaped_hash}' WHERE email = 'manmohan@mailinator.com';"
        cmd_mysql = f'mysql -u shikshalaya -pSikshDb@2025 shikshalaya -e "{sql}"'
        
        stdin, stdout, stderr = client.exec_command(cmd_mysql)
        print("MySQL Output:", stdout.read().decode('utf-8'))
        print("MySQL Error:", stderr.read().decode('utf-8'))
        
        client.close()
        print("Manmohan's password updated to 123456 successfully!")
    except Exception as e:
        print("Error:", e)

if __name__ == "__main__":
    main()
