import paramiko

def main():
    try:
        client = paramiko.SSHClient()
        client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
        client.connect('168.144.121.95', username='root', password='InuruM@2612i', timeout=15)
        
        # Generate hash on remote server using its node/bcryptjs
        cmd_hash = "node -e \"const bcrypt = require('/var/www/shikshalaya-server/node_modules/bcryptjs'); console.log(bcrypt.hashSync('Principal@123', 12))\""
        stdin, stdout, stderr = client.exec_command(cmd_hash)
        pwd_hash = stdout.read().decode('utf-8').strip()
        err_hash = stderr.read().decode('utf-8').strip()
        
        if err_hash or not pwd_hash:
            print("Hash generation failed:", err_hash)
            client.close()
            return
            
        print("Generated Hash:", pwd_hash)
        
        # Update user password in MySQL
        sql = f"UPDATE users SET password = '{pwd_hash}' WHERE email = 'principalpatepur@gmail.com';"
        cmd_mysql = f'mysql -u shikshalaya -pSikshDb@2025 shikshalaya -e "{sql}"'
        
        stdin, stdout, stderr = client.exec_command(cmd_mysql)
        out = stdout.read().decode('utf-8')
        err = stderr.read().decode('utf-8')
        
        print("MySQL Output:", out)
        print("MySQL Error:", err)
        
        client.close()
        print("Password updated successfully!")
    except Exception as e:
        print("Error:", e)

if __name__ == "__main__":
    main()
