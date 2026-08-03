import paramiko

HOST = '168.144.121.95'
USER = 'root'
PASS = 'InuruM@2612i'

ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
try:
    ssh.connect(HOST, username=USER, password=PASS)
    
    # 1. Count of students where guardianEmail != users.email
    query_students_email_drift = """
    mysql -u shikshalaya -p'SikshDb@2025' -D shikshalaya -e "
    select s.id as studentId, s.name as studentName, s.guardianEmail as studentGuardianEmail, u.id as userId, u.email as userEmail
    from students s
    join student_guardians sg on s.id = sg.studentId
    join guardians g on sg.guardianId = g.id
    join users u on g.userId = u.id
    where COALESCE(s.guardianEmail, '') != COALESCE(u.email, '');
    "
    """
    stdin, stdout, stderr = ssh.exec_command(query_students_email_drift)
    print("=== STUDENTS VS USERS EMAIL DRIFT ===")
    print(stdout.read().decode())

    # 2. Count of students where guardianPhone != users.phone
    query_students_phone_drift = """
    mysql -u shikshalaya -p'SikshDb@2025' -D shikshalaya -e "
    select s.id as studentId, s.name as studentName, s.guardianPhone as studentGuardianPhone, u.id as userId, u.phone as userPhone
    from students s
    join student_guardians sg on s.id = sg.studentId
    join guardians g on sg.guardianId = g.id
    join users u on g.userId = u.id
    where COALESCE(s.guardianPhone, '') != COALESCE(u.phone, '');
    "
    """
    stdin, stdout, stderr = ssh.exec_command(query_students_phone_drift)
    print("=== STUDENTS VS USERS PHONE DRIFT ===")
    print(stdout.read().decode())

    # 3. Count of guardians where email != users.email
    query_guardians_email_drift = """
    mysql -u shikshalaya -p'SikshDb@2025' -D shikshalaya -e "
    select g.id as guardianId, g.name as guardianName, g.email as guardianEmail, u.id as userId, u.email as userEmail
    from guardians g
    join users u on g.userId = u.id
    where COALESCE(g.email, '') != COALESCE(u.email, '');
    "
    """
    stdin, stdout, stderr = ssh.exec_command(query_guardians_email_drift)
    print("=== GUARDIANS VS USERS EMAIL DRIFT ===")
    print(stdout.read().decode())

    # 4. Count of guardians where phone != users.phone
    query_guardians_phone_drift = """
    mysql -u shikshalaya -p'SikshDb@2025' -D shikshalaya -e "
    select g.id as guardianId, g.name as guardianName, g.phone as guardianPhone, u.id as userId, u.phone as userPhone
    from guardians g
    join users u on g.userId = u.id
    where COALESCE(g.phone, '') != COALESCE(u.phone, '');
    "
    """
    stdin, stdout, stderr = ssh.exec_command(query_guardians_phone_drift)
    print("=== GUARDIANS VS USERS PHONE DRIFT ===")
    print(stdout.read().decode())

    # Count tables
    count_query = """
    mysql -u shikshalaya -p'SikshDb@2025' -D shikshalaya -e "
    select 
      (select count(*) from students) as studentCount,
      (select count(*) from guardians) as guardianCount,
      (select count(*) from student_guardians) as relationCount,
      (select count(*) from users where role = 'parent') as parentUserCount;
    "
    """
    stdin, stdout, stderr = ssh.exec_command(count_query)
    print("=== TABLE ROW COUNTS ===")
    print(stdout.read().decode())

    # Count unprovisioned students
    unprovisioned_query = """
    mysql -u shikshalaya -p'SikshDb@2025' -D shikshalaya -e "
    select count(*) as unprovisionedCount from students 
    where guardianPhone is not null and Trim(guardianPhone) != ''
    and id not in (select studentId from student_guardians);
    "
    """
    stdin, stdout, stderr = ssh.exec_command(unprovisioned_query)
    print("=== UNPROVISIONED STUDENTS COUNTS ===")
    print(stdout.read().decode())

    ssh.close()
except Exception as e:
    print(e)
