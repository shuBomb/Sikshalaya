import paramiko
import json
import re

def run_query(client, sql):
    sql_escaped = sql.replace('"', '\\"')
    cmd = f'mysql -u shikshalaya -pSikshDb@2025 shikshalaya -e "{sql_escaped}" --batch --html'
    stdin, stdout, stderr = client.exec_command(cmd)
    output = stdout.read().decode('utf-8')
    err = stderr.read().decode('utf-8')
    
    clean_err = ""
    if err:
        lines = err.split('\n')
        clean_lines = [l for l in lines if "Using a password on the command line interface can be insecure" not in l and l.strip()]
        clean_err = "\n".join(clean_lines)
        
    if clean_err:
        print(f"Error executing query: {sql}\nError: {clean_err}")
    return output

def parse_html_table(html):
    if not html or "table" not in html.lower():
        return []
    
    rows = []
    headers = []
    # Replace newlines inside <tr> to make sure everything is in one line per row if mysql splits it
    # But usually mysql produces one row per line. Let's do a robust regex to find all TRs:
    trs = re.findall(r'<tr.*?>(.*?)</tr>', html, re.IGNORECASE | re.DOTALL)
    for index, tr_content in enumerate(trs):
        if index == 0:
            headers = re.findall(r'<th.*?>(.*?)</th>', tr_content, re.IGNORECASE | re.DOTALL)
            # clean up headers
            headers = [h.strip() for h in headers]
        else:
            values = re.findall(r'<td.*?>(.*?)</td>', tr_content, re.IGNORECASE | re.DOTALL)
            values = [v.strip() for v in values]
            if len(values) == len(headers):
                rows.append(dict(zip(headers, values)))
    return rows

def get_count(rows, key='count'):
    if not rows:
        return 0
    # Try case-insensitive key lookup
    for row in rows:
        for k, v in row.items():
            if k.lower() == key.lower():
                try:
                    return int(v)
                except ValueError:
                    return v
    return 0

def main():
    client = paramiko.SSHClient()
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    try:
        client.connect("168.144.121.95", username="root", password="InuruM@2612i", timeout=10)
        
        results = {}
        
        # 1. Total student counts and student count with guardians
        total_students_active_html = run_query(client, "SELECT COUNT(*) as count FROM students WHERE isActive = 1")
        total_students_inactive_html = run_query(client, "SELECT COUNT(*) as count FROM students WHERE isActive = 0")
        students_with_guardians_active_html = run_query(client, "SELECT COUNT(DISTINCT studentId) as count FROM student_guardians sg JOIN students s ON sg.studentId = s.id WHERE s.isActive = 1")
        students_with_guardians_all_html = run_query(client, "SELECT COUNT(DISTINCT studentId) as count FROM student_guardians")
        
        results['total_students_active'] = get_count(parse_html_table(total_students_active_html))
        results['total_students_inactive'] = get_count(parse_html_table(total_students_inactive_html))
        results['students_with_guardians_active'] = get_count(parse_html_table(students_with_guardians_active_html))
        results['students_with_guardians_all'] = get_count(parse_html_table(students_with_guardians_all_html))

        # 2. Guardians with multiple children
        guardians_mult_children_active_html = run_query(client, "SELECT COUNT(*) as count FROM (SELECT guardianId FROM student_guardians sg JOIN students s ON sg.studentId = s.id WHERE s.isActive = 1 GROUP BY guardianId HAVING COUNT(studentId) > 1) AS sub")
        guardians_mult_children_all_html = run_query(client, "SELECT COUNT(*) as count FROM (SELECT guardianId FROM student_guardians GROUP BY guardianId HAVING COUNT(studentId) > 1) AS sub")
        total_guardians_html = run_query(client, "SELECT COUNT(*) as count FROM guardians")
        total_guardians_active_html = run_query(client, "SELECT COUNT(*) as count FROM guardians WHERE isActive = 1")
        
        results['guardians_mult_children_active'] = get_count(parse_html_table(guardians_mult_children_active_html))
        results['guardians_mult_children_all'] = get_count(parse_html_table(guardians_mult_children_all_html))
        results['total_guardians'] = get_count(parse_html_table(total_guardians_html))
        results['total_guardians_active'] = get_count(parse_html_table(total_guardians_active_html))

        # 3. Teachers assigned as class teachers
        teachers_as_class_teachers_html = run_query(client, "SELECT COUNT(DISTINCT classTeacherId) as count FROM classes WHERE classTeacherId IS NOT NULL")
        teachers_active_as_class_teachers_html = run_query(client, "SELECT COUNT(DISTINCT c.classTeacherId) as count FROM classes c JOIN teachers t ON c.classTeacherId = t.id WHERE t.isActive = 1")
        total_teachers_html = run_query(client, "SELECT COUNT(*) as count FROM teachers")
        total_teachers_active_html = run_query(client, "SELECT COUNT(*) as count FROM teachers WHERE isActive = 1")
        
        results['teachers_as_class_teachers'] = get_count(parse_html_table(teachers_as_class_teachers_html))
        results['teachers_active_as_class_teachers'] = get_count(parse_html_table(teachers_active_as_class_teachers_html))
        results['total_teachers'] = get_count(parse_html_table(total_teachers_html))
        results['total_teachers_active'] = get_count(parse_html_table(total_teachers_active_html))

        # 4. Classes containing active students
        classes_with_active_students_html = run_query(client, "SELECT COUNT(DISTINCT classId) as count FROM students WHERE classId IS NOT NULL AND isActive = 1")
        total_classes_html = run_query(client, "SELECT COUNT(*) as count FROM classes")
        
        results['classes_with_active_students'] = get_count(parse_html_table(classes_with_active_students_html))
        results['total_classes'] = get_count(parse_html_table(total_classes_html))

        # 5. Orphan records audit
        orphans = {}
        orphans['student_guardians_to_student'] = get_count(parse_html_table(run_query(client, "SELECT COUNT(*) as count FROM student_guardians WHERE studentId NOT IN (SELECT id FROM students)")))
        orphans['student_guardians_to_guardian'] = get_count(parse_html_table(run_query(client, "SELECT COUNT(*) as count FROM student_guardians WHERE guardianId NOT IN (SELECT id FROM guardians)")))
        orphans['students_to_class'] = get_count(parse_html_table(run_query(client, "SELECT COUNT(*) as count FROM students WHERE classId IS NOT NULL AND classId NOT IN (SELECT id FROM classes)")))
        orphans['classes_to_teacher'] = get_count(parse_html_table(run_query(client, "SELECT COUNT(*) as count FROM classes WHERE classTeacherId IS NOT NULL AND classTeacherId NOT IN (SELECT id FROM teachers)")))
        orphans['attendance_to_class'] = get_count(parse_html_table(run_query(client, "SELECT COUNT(*) as count FROM attendance WHERE classId NOT IN (SELECT id FROM classes)")))
        orphans['fees_to_student'] = get_count(parse_html_table(run_query(client, "SELECT COUNT(*) as count FROM fees WHERE studentId NOT IN (SELECT id FROM students)")))
        orphans['marks_to_student'] = get_count(parse_html_table(run_query(client, "SELECT COUNT(*) as count FROM marks WHERE studentId NOT IN (SELECT id FROM students)")))
        orphans['marks_to_assessment'] = get_count(parse_html_table(run_query(client, "SELECT COUNT(*) as count FROM marks WHERE assessmentId NOT IN (SELECT id FROM assessments)")))
        orphans['behaviour_logs_to_student'] = get_count(parse_html_table(run_query(client, "SELECT COUNT(*) as count FROM behaviour_logs WHERE studentId NOT IN (SELECT id FROM students)")))
        orphans['assessments_to_chapter'] = get_count(parse_html_table(run_query(client, "SELECT COUNT(*) as count FROM assessments WHERE chapterId IS NOT NULL AND chapterId NOT IN (SELECT id FROM chapters)")))
        orphans['teachers_to_user'] = get_count(parse_html_table(run_query(client, "SELECT COUNT(*) as count FROM teachers WHERE userId IS NOT NULL AND userId NOT IN (SELECT id FROM users)")))
        orphans['guardians_to_user'] = get_count(parse_html_table(run_query(client, "SELECT COUNT(*) as count FROM guardians WHERE userId NOT IN (SELECT id FROM users)")))
        orphans['device_tokens_to_user'] = get_count(parse_html_table(run_query(client, "SELECT COUNT(*) as count FROM device_tokens WHERE userId NOT IN (SELECT id FROM users)")))
        orphans['notifications_to_user'] = get_count(parse_html_table(run_query(client, "SELECT COUNT(*) as count FROM notifications WHERE userId NOT IN (SELECT id FROM users)")))
        
        results['orphans'] = orphans

        # 6. Foreign key constraints details
        fk_query = """
        SELECT TABLE_NAME, COLUMN_NAME, CONSTRAINT_NAME, REFERENCED_TABLE_NAME, REFERENCED_COLUMN_NAME
        FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
        WHERE TABLE_SCHEMA = 'shikshalaya' AND REFERENCED_TABLE_NAME IS NOT NULL
        """
        fkeys = parse_html_table(run_query(client, fk_query))
        results['foreign_keys'] = fkeys

        # 7. Cascade rules details
        cascade_query = """
        SELECT rc.CONSTRAINT_NAME, rc.TABLE_NAME, rc.REFERENCED_TABLE_NAME, rc.DELETE_RULE, rc.UPDATE_RULE
        FROM INFORMATION_SCHEMA.REFERENTIAL_CONSTRAINTS rc
        WHERE rc.CONSTRAINT_SCHEMA = 'shikshalaya'
        """
        cascades = parse_html_table(run_query(client, cascade_query))
        results['cascades'] = cascades

        # Save to file
        with open('scratch/audit_results.json', 'w') as f:
            json.dump(results, f, indent=4)
        
        print("Audit completed successfully! Results written to scratch/audit_results.json")
        client.close()
    except Exception as e:
        import traceback
        print("Audit script failed:", e)
        traceback.print_exc()

if __name__ == '__main__':
    main()
