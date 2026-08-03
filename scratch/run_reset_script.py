import paramiko
import os

def main():
    try:
        client = paramiko.SSHClient()
        client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
        client.connect('168.144.121.95', username='root', password='InuruM@2612i', timeout=15)
        
        # Write Node.js code
        node_code = """
require('/var/www/shikshalaya-server/node_modules/dotenv').config({ path: '/var/www/shikshalaya-server/.env' });
const { User } = require('/var/www/shikshalaya-server/models');
const bcrypt = require('/var/www/shikshalaya-server/node_modules/bcryptjs');

async function run() {
  const hash = await bcrypt.hash('123456', 12);
  await User.update({ password: hash }, { where: { email: ['guardian@mailinator.com', 'varsha@mailinator.com'] } });
  console.log("SUCCESS");
  process.exit(0);
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
"""
        sftp = client.open_sftp()
        with sftp.file('/tmp/reset_parents.js', 'w') as f:
            f.write(node_code)
        sftp.close()
        
        # Run node script
        print("Running node script on server to reset passwords...")
        stdin, stdout, stderr = client.exec_command('NODE_ENV=production node /tmp/reset_parents.js')
        out = stdout.read().decode('utf-8').strip()
        err = stderr.read().decode('utf-8').strip()
        
        print("Stdout:", out)
        if err:
            print("Stderr:", err)
            
        client.close()
    except Exception as e:
        print("Error:", e)

if __name__ == "__main__":
    main()
