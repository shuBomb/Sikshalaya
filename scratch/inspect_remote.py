import paramiko

client = paramiko.SSHClient()
client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
try:
    client.connect("168.144.121.95", username="root", password="InuruM@2612i", timeout=10)
    
    print("=== Testing registration endpoint via Python on remote server ===")
    
    py_code = """
import urllib.request
import json

token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6NTIsImlhdCI6MTc4MTcwMDQ0MywiZXhwIjoxNzgyMzA1MjQzfQ.fIc6uU_DX8BHRpRLtWT_W4lyP_8Kq48Fakg2wAlzUuY"
body = {
    "token": "cxcfcfzVTGG9uzms7K6utL:APA91bHbYbEFNmPfbB7w2fuhuZPWCAuFC01PesRdazmbeKKZ3z4Sl5Tqh5nzHWFBuLR-AoSK6IEm7uxlKhsM4SBBNuuqOe41z7hiJB-6hshBvF7S5lXGKNU",
    "deviceType": "android",
    "deviceId": "662b8f05-193f-4e2e-9fb5-e16257efd404"
}

req = urllib.request.Request(
    "http://localhost:5000/api/notifications/register-token",
    data=json.dumps(body).encode('utf-8'),
    headers={
        'Content-Type': 'application/json',
        'Authorization': f'Bearer {token}'
    },
    method='POST'
)

try:
    with urllib.request.urlopen(req) as response:
        print("Status:", response.status)
        print("Response:", response.read().decode())
except urllib.error.HTTPError as e:
    print("HTTP Error:", e.code)
    print("Details:", e.read().decode())
except Exception as e:
    print("Error:", e)
"""
    # Write py_code to a temporary file on the remote server and run it
    sftp = client.open_sftp()
    with sftp.open("/tmp/test_reg.py", "w") as f:
        f.write(py_code)
    sftp.close()
    
    stdin, stdout, stderr = client.exec_command("python3 /tmp/test_reg.py")
    print("STDOUT:")
    print(stdout.read().decode())
    print("STDERR:")
    print(stderr.read().decode())
    
    # Clean up remote
    client.exec_command("rm /tmp/test_reg.py")
    
    client.close()
except Exception as e:
    print(e)
