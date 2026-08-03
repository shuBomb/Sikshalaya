import paramiko

def main():
    try:
        client = paramiko.SSHClient()
        client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
        client.connect('168.144.121.95', username='root', password='InuruM@2612i', timeout=15)
        
        # Describe table
        print("--- SCHEMA ---")
        stdin, stdout, stderr = client.exec_command('mysql -u shikshalaya -pSikshDb@2025 shikshalaya -e "DESCRIBE fees;"')
        print(stdout.read().decode('utf-8'))
        
        # Show indexes
        print("--- INDEXES ---")
        stdin, stdout, stderr = client.exec_command('mysql -u shikshalaya -pSikshDb@2025 shikshalaya -e "SHOW INDEX FROM fees;"')
        print(stdout.read().decode('utf-8'))
        
        # Show foreign key constraints
        print("--- FOREIGN KEYS ---")
        sql_fk = """
        SELECT TABLE_NAME, COLUMN_NAME, CONSTRAINT_NAME, REFERENCED_TABLE_NAME, REFERENCED_COLUMN_NAME
        FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
        WHERE TABLE_SCHEMA = 'shikshalaya' AND TABLE_NAME = 'fees' AND REFERENCED_TABLE_NAME IS NOT NULL;
        """
        stdin, stdout, stderr = client.exec_command(f'mysql -u shikshalaya -pSikshDb@2025 shikshalaya -e "{sql_fk}"')
        print(stdout.read().decode('utf-8'))
        
        client.close()
    except Exception as e:
        print("Error:", e)

if __name__ == "__main__":
    main()
