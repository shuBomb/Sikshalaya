import paramiko

def main():
    try:
        client = paramiko.SSHClient()
        client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
        client.connect('168.144.121.95', username='root', password='InuruM@2612i', timeout=15)
        
        # 1. Clean existing fees
        print("Cleaning existing fee records...")
        sql_delete = "DELETE FROM fees WHERE studentId IN (425, 426, 427);"
        client.exec_command(f'mysql -u shikshalaya -pSikshDb@2025 shikshalaya -e "{sql_delete}"')
        
        # 2. Insert new seed fees
        print("Inserting seed fee records...")
        queries = [
            # Harsh pal (ID 425)
            "INSERT INTO fees (schoolId, studentId, term, dueDate, items, totalAmount, paidAmount, status, createdAt, updatedAt) VALUES (8, 425, 'Term 1 2025-26', '2025-05-31', '[{\\\"label\\\": \\\"Tuition Fee\\\", \\\"amount\\\": 8000}, {\\\"label\\\": \\\"Development Fee\\\", \\\"amount\\\": 1500}, {\\\"label\\\": \\\"Sports Fee\\\", \\\"amount\\\": 500}]', 10000.00, 10000.00, 'paid', NOW(), NOW());",
            "INSERT INTO fees (schoolId, studentId, term, dueDate, items, totalAmount, paidAmount, status, createdAt, updatedAt) VALUES (8, 425, 'Term 2 2025-26', '2026-10-31', '[{\\\"label\\\": \\\"Tuition Fee\\\", \\\"amount\\\": 8000}, {\\\"label\\\": \\\"Exam Fee\\\", \\\"amount\\\": 1200}, {\\\"label\\\": \\\"Library Fee\\\", \\\"amount\\\": 300}]', 9500.00, 0.00, 'pending', NOW(), NOW());",
            # Tina Pal (ID 426)
            "INSERT INTO fees (schoolId, studentId, term, dueDate, items, totalAmount, paidAmount, status, createdAt, updatedAt) VALUES (8, 426, 'Term 1 2025-26', '2025-05-31', '[{\\\"label\\\": \\\"Tuition Fee\\\", \\\"amount\\\": 8000}, {\\\"label\\\": \\\"Development Fee\\\", \\\"amount\\\": 1500}, {\\\"label\\\": \\\"Sports Fee\\\", \\\"amount\\\": 500}]', 10000.00, 10000.00, 'paid', NOW(), NOW());",
            "INSERT INTO fees (schoolId, studentId, term, dueDate, items, totalAmount, paidAmount, status, createdAt, updatedAt) VALUES (8, 426, 'Term 2 2025-26', '2025-10-31', '[{\\\"label\\\": \\\"Tuition Fee\\\", \\\"amount\\\": 8000}, {\\\"label\\\": \\\"Exam Fee\\\", \\\"amount\\\": 1200}, {\\\"label\\\": \\\"Library Fee\\\", \\\"amount\\\": 300}]', 9500.00, 3000.00, 'overdue', NOW(), NOW());",
            # Harsh Pal (ID 427)
            "INSERT INTO fees (schoolId, studentId, term, dueDate, items, totalAmount, paidAmount, status, createdAt, updatedAt) VALUES (10, 427, 'Term 1 2025-26', '2025-06-15', '[{\\\"label\\\": \\\"Tuition Fee\\\", \\\"amount\\\": 12000}, {\\\"label\\\": \\\"Lab Fee\\\", \\\"amount\\\": 3000}]', 15000.00, 10000.00, 'overdue', NOW(), NOW());"
        ]
        
        for q in queries:
            stdin, stdout, stderr = client.exec_command(f'mysql -u shikshalaya -pSikshDb@2025 shikshalaya -e "{q}"')
            err = stderr.read().decode('utf-8')
            if err:
                print("Error in query:", err)
        
        # 3. Verify
        print("Verifying insertion...")
        sql_select = "SELECT id, studentId, term, totalAmount, paidAmount, status FROM fees;"
        stdin, stdout, stderr = client.exec_command(f'mysql -u shikshalaya -pSikshDb@2025 shikshalaya -e "{sql_select}"')
        print(stdout.read().decode('utf-8'))
        
        client.close()
    except Exception as e:
        print("Error:", e)

if __name__ == "__main__":
    main()
