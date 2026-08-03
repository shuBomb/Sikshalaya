import paramiko
import sys

HOST = '168.144.121.95'
USER = 'root'
PASS = 'InuruM@2612i'

def main():
    print("🚀 Connecting to VPS...")
    client = paramiko.SSHClient()
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    client.connect(HOST, username=USER, password=PASS, timeout=20)
    sftp = client.open_sftp()
    
    print("📁 Uploading validate_production.cjs...")
    sftp.put(
        '/home/devashish/Inurum Flutter Project/Sikshalaya/scratch/validate_production.cjs',
        '/tmp/validate_production.cjs'
    )
    
    print("⚙️ Executing validation script on VPS...")
    stdin, stdout, stderr = client.exec_command('node /tmp/validate_production.cjs')
    
    out_content = stdout.read().decode('utf-8', errors='replace')
    err_content = stderr.read().decode('utf-8', errors='replace')
    
    print("\n--- STDOUT ---")
    print(out_content)
    print("--- STDERR ---")
    print(err_content)
    
    print("🧹 Cleaning up temp file on VPS...")
    client.exec_command('rm /tmp/validate_production.cjs')
    
    sftp.close()
    client.close()
    
    if "FINAL REPORT JSON:" in out_content:
        print("\n🎉 VPS validation execution succeeded!")
        sys.exit(0)
    else:
        print("\n❌ VPS validation execution failed!")
        sys.exit(1)

if __name__ == '__main__':
    main()
