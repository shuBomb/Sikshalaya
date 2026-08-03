import json
import urllib.request
import urllib.parse

def main():
    try:
        # 1. Test Parent Authentication (Rishabh Pal - guardian@mailinator.com)
        print("--- Testing Authentication for guardian@mailinator.com ---")
        login_url = "http://168.144.121.95/api/auth/login"
        login_data = json.dumps({"email": "guardian@mailinator.com", "password": "123456"}).encode('utf-8')
        req = urllib.request.Request(login_url, data=login_data, headers={'Content-Type': 'application/json'})
        
        with urllib.request.urlopen(req) as response:
            res_body = json.loads(response.read().decode())
            token = res_body.get('token')
            print("Successfully authenticated. Token retrieved.")
            
        # 2. Request Child Fees (Harsh pal - Student ID 425)
        print("\n--- Testing GET /api/parent/child/425/fees (Harsh pal) ---")
        fees_url_425 = "http://168.144.121.95/api/parent/child/425/fees"
        req_fees_425 = urllib.request.Request(fees_url_425, headers={'Authorization': f'Bearer {token}'})
        with urllib.request.urlopen(req_fees_425) as response:
            res_body = json.loads(response.read().decode())
            print(json.dumps(res_body, indent=2))
            
        # 3. Request Child Fees (Tina Pal - Student ID 426)
        print("\n--- Testing GET /api/parent/child/426/fees (Tina Pal) ---")
        fees_url_426 = "http://168.144.121.95/api/parent/child/426/fees"
        req_fees_426 = urllib.request.Request(fees_url_426, headers={'Authorization': f'Bearer {token}'})
        with urllib.request.urlopen(req_fees_426) as response:
            res_body = json.loads(response.read().decode())
            print(json.dumps(res_body, indent=2))

        # 4. Try to request general /api/fees to verify route authorization leak fix
        print("\n--- Testing general GET /api/fees route protection ---")
        general_fees_url = "http://168.144.121.95/api/fees?studentId=425"
        req_general = urllib.request.Request(general_fees_url, headers={'Authorization': f'Bearer {token}'})
        try:
            with urllib.request.urlopen(req_general) as response:
                print("[WARNING] General fees endpoint is still accessible by parents!")
        except urllib.request.HTTPError as e:
            print(f"General fees endpoint access result: HTTP {e.code} (Expected 403 Forbidden)")

        # 5. Test Parent Authentication (Varsha Pal - varsha@mailinator.com)
        print("\n--- Testing Authentication for varsha@mailinator.com ---")
        login_data_varsha = json.dumps({"email": "varsha@mailinator.com", "password": "123456"}).encode('utf-8')
        req_v = urllib.request.Request(login_url, data=login_data_varsha, headers={'Content-Type': 'application/json'})
        with urllib.request.urlopen(req_v) as response:
            res_body_v = json.loads(response.read().decode())
            token_v = res_body_v.get('token')
            print("Successfully authenticated Varsha Pal. Token retrieved.")

        # 6. Request Child Fees (Harsh Pal - Student ID 427)
        print("\n--- Testing GET /api/parent/child/427/fees (Harsh Pal) ---")
        fees_url_427 = "http://168.144.121.95/api/parent/child/427/fees"
        req_fees_427 = urllib.request.Request(fees_url_427, headers={'Authorization': f'Bearer {token_v}'})
        with urllib.request.urlopen(req_fees_427) as response:
            res_body = json.loads(response.read().decode())
            print(json.dumps(res_body, indent=2))

        # 7. Request unauthorized child fees (Varsha Pal requesting Harsh pal ID 425)
        print("\n--- Testing unauthorized access (Varsha Pal -> student 425) ---")
        req_unauth = urllib.request.Request(fees_url_425, headers={'Authorization': f'Bearer {token_v}'})
        try:
            with urllib.request.urlopen(req_unauth) as response:
                print("[WARNING] Varsha Pal was able to access Harsh pal's fees!")
        except urllib.request.HTTPError as e:
            print(f"Unauthorized access check result: HTTP {e.code} (Expected 403 Forbidden)")

    except Exception as e:
        print("Execution failed:", e)

if __name__ == "__main__":
    main()
