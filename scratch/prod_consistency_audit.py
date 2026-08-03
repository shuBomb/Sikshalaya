import paramiko

HOST = '168.144.121.95'
USER = 'root'
PASS = 'InuruM@2612i'

queries = {
    "1. Students with guardianPhone but no StudentGuardian link": """
        SELECT COUNT(*) FROM students 
        WHERE guardianPhone IS NOT NULL AND TRIM(guardianPhone) != ''
        AND id NOT IN (SELECT studentId FROM student_guardians);
    """,
    "2. Students with guardianEmail but no Guardian link": """
        SELECT COUNT(*) FROM students 
        WHERE guardianEmail IS NOT NULL AND TRIM(guardianEmail) != ''
        AND id NOT IN (
            SELECT sg.studentId FROM student_guardians sg
            JOIN guardians g ON sg.guardianId = g.id
        );
    """,
    "3. Guardians without User records": """
        SELECT COUNT(*) FROM guardians 
        WHERE userId IS NULL OR userId NOT IN (SELECT id FROM users);
    """,
    "4. StudentGuardian links pointing to missing records": """
        SELECT COUNT(*) FROM student_guardians 
        WHERE studentId NOT IN (SELECT id FROM students) 
        OR guardianId NOT IN (SELECT id FROM guardians);
    """,
    "5. Duplicate parents by phone in users": """
        SELECT phone, COUNT(*) as cnt FROM users 
        WHERE role = 'parent' AND phone IS NOT NULL AND TRIM(phone) != ''
        GROUP BY phone HAVING COUNT(*) > 1;
    """,
    "6. Duplicate parents by email in users": """
        SELECT email, COUNT(*) as cnt FROM users 
        WHERE role = 'parent' AND email IS NOT NULL AND TRIM(email) != ''
        GROUP BY email HAVING COUNT(*) > 1;
    """,
    "7. Duplicate guardians by phone": """
        SELECT phone, COUNT(*) as cnt FROM guardians 
        WHERE phone IS NOT NULL AND TRIM(phone) != ''
        GROUP BY phone HAVING COUNT(*) > 1;
    """,
    "8. Students whose guardian data differs from linked Guardian/User records": """
        SELECT COUNT(*) FROM students s
        JOIN student_guardians sg ON s.id = sg.studentId
        JOIN guardians g ON sg.guardianId = g.id
        JOIN users u ON g.userId = u.id
        WHERE COALESCE(s.guardianName, '') != COALESCE(g.name, '')
        OR COALESCE(s.guardianPhone, '') != COALESCE(g.phone, '')
        OR COALESCE(s.guardianEmail, '') != COALESCE(u.email, '');
    """
}

ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
try:
    ssh.connect(HOST, username=USER, password=PASS)
    
    for title, sql in queries.items():
        cmd = f"mysql -u shikshalaya -p'SikshDb@2025' -D shikshalaya -e \"{sql.strip()}\""
        stdin, stdout, stderr = ssh.exec_command(cmd)
        result = stdout.read().decode().strip()
        print(f"=== {title} ===")
        print(result if result else "No records found / 0")
        print()
        
    ssh.close()
except Exception as e:
    print(e)
