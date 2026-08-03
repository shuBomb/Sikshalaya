import paramiko
import json

def main():
    try:
        client = paramiko.SSHClient()
        client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
        client.connect('168.144.121.95', username='root', password='InuruM@2612i', timeout=15)
        
        # 1. Login curl
        login_cmd = "curl -s -X POST http://localhost:5000/api/auth/login -H 'Content-Type: application/json' -d '{\"email\":\"principalpatepur@gmail.com\",\"password\":\"Principal@123\"}'"
        stdin, stdout, stderr = client.exec_command(login_cmd)
        res_text = stdout.read().decode('utf-8')
        
        print("Login Raw Response:", res_text)
        res_data = json.loads(res_text)
        token = res_data.get('token')
        
        if not token:
            print("Failed to get token!")
            client.close()
            return
            
        # 2. Create notice curl
        notice_payload = {
            "title": "Test notice from Curl",
            "body": "This is a test notice body.",
            "priority": "info",
            "audience": "Parents"
        }
        notice_payload_str = json.dumps(notice_payload).replace("'", "'\\''")
        
        notice_cmd = f"curl -s -X POST http://localhost:5000/api/notices -H 'Content-Type: application/json' -H 'Authorization: Bearer {token}' -d '{notice_payload_str}'"
        stdin, stdout, stderr = client.exec_command(notice_cmd)
        notice_res = stdout.read().decode('utf-8')
        print("Notice creation response:", notice_res)
        
        client.close()
    except Exception as e:
        print("Error:", e)

if __name__ == "__main__":
    main()
