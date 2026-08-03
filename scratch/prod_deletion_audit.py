import paramiko

HOST = '168.144.121.95'
USER = 'root'
PASS = 'InuruM@2612i'

queries = {
    "1. Students with guardians": """
        SELECT COUNT(DISTINCT studentId) FROM student_guardians;
    """,
    "2. Guardians with multiple children": """
        SELECT COUNT(*) FROM (
            SELECT guardianId FROM student_guardians 
            GROUP BY guardianId HAVING COUNT(*) > 1
        ) as temp;
    """,
    "3. Teachers assigned as class teachers": """
        SELECT COUNT(DISTINCT classTeacherId) FROM classes WHERE classTeacherId IS NOT NULL;
    """,
    "4. Classes containing active students": """
        SELECT COUNT(DISTINCT classId) FROM students WHERE isActive = 1 AND classId IS NOT NULL;
    """,
    "5a. Student orphans (classId pointing to missing class)": """
        SELECT COUNT(*) FROM students WHERE classId IS NOT NULL AND classId NOT IN (SELECT id FROM classes);
    """,
    "5b. Class orphans (classTeacherId pointing to missing teacher)": """
        SELECT COUNT(*) FROM classes WHERE classTeacherId IS NOT NULL AND classTeacherId NOT IN (SELECT id FROM teachers);
    """,
    "5c. Guardian orphans (userId pointing to missing user)": """
        SELECT COUNT(*) FROM guardians WHERE userId IS NOT NULL AND userId NOT IN (SELECT id FROM users);
    """,
    "5d. StudentGuardian link orphans": """
        SELECT COUNT(*) FROM student_guardians 
        WHERE studentId NOT IN (SELECT id FROM students) 
        OR guardianId NOT IN (SELECT id FROM guardians);
    """,
    "6 & 7. Database Foreign Keys and Cascade Rules": """
        SELECT 
            rc.CONSTRAINT_NAME,
            kcu.TABLE_NAME,
            kcu.COLUMN_NAME,
            kcu.REFERENCED_TABLE_NAME,
            kcu.REFERENCED_COLUMN_NAME,
            rc.DELETE_RULE
        FROM INFORMATION_SCHEMA.REFERENTIAL_CONSTRAINTS rc
        JOIN INFORMATION_SCHEMA.KEY_COLUMN_USAGE kcu
            ON rc.CONSTRAINT_NAME = kcu.CONSTRAINT_NAME
            AND rc.CONSTRAINT_SCHEMA = kcu.TABLE_SCHEMA
        WHERE rc.CONSTRAINT_SCHEMA = 'shikshalaya';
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
