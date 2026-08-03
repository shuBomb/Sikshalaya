import paramiko

def main():
    try:
        client = paramiko.SSHClient()
        client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
        client.connect('168.144.121.95', username='root', password='InuruM@2612i', timeout=15)
        
        # Query StudentGuardian relationships
        sql_sg = "SELECT sg.studentId, s.name AS studentName, sg.guardianId, g.name AS guardianName, sg.relation, g.userId FROM student_guardians sg JOIN students s ON sg.studentId = s.id JOIN guardians g ON sg.guardianId = g.id WHERE sg.studentId IN (425, 426, 427);"
        print("--- STUDENT GUARDIANS ---")
        stdin, stdout, stderr = client.exec_command(f'mysql -u shikshalaya -pSikshDb@2025 shikshalaya -e "{sql_sg}"')
        print(stdout.read().decode('utf-8'))
        
        # Query User details for those userIds
        sql_users = "SELECT id, name, email, role, phone, isActive FROM users WHERE id IN (SELECT userId FROM guardians WHERE id IN (SELECT guardianId FROM student_guardians WHERE studentId IN (425, 426, 427)));"
        print("--- USERS ---")
        stdin, stdout, stderr = client.exec_command(f'mysql -u shikshalaya -pSikshDb@2025 shikshalaya -e "{sql_users}"')
        print(stdout.read().decode('utf-8'))
        
        client.close()
    except Exception as e:
        print("Error:", e)

if __name__ == "__main__":
    main()
