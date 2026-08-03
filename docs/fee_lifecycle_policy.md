# Fee Management System - Soft-Delete & Lifecycle Policy

This document outlines the operational lifecycle, deactivation constraints, and data retention policies for all entities in the Fee Management module.

---

## 1. Lifecycle & Soft-Delete Matrix

| Entity | Allowed Actions | Delete Mode | Cascades | Reason / Business Rule |
| :--- | :--- | :--- | :--- | :--- |
| **Academic Year** | Create, Update, Archive | Archive Only | None | Closing or archiving an academic year preserves all underlying financial ledgers and schedules. |
| **Fee Head** | Create, Update, Delete, Archive | Archive or Hard-Delete | None | Hard delete is only allowed if never referenced in any structure or installment. Otherwise, it is soft-archived. |
| **Fee Structure** | Create, Update, Archive | Archive Only | None | Locked once set to `ACTIVE`. Archiving is prohibited if assigned to any class or student. |
| **Fee Assignment** | Create, Close | Close Only (Never Delete) | None | Once assigned, closing writes an audit trail. We never delete historical assignments. |
| **Student Financial Account** | Create, Deactivate, Close | Deactivate/Close Only | None | Represents a student's permanent financial identity. Never deleted, even if a student leaves the school. |
| **Student Installment Schedule** | Create | Never Delete (Immutable) | None | Generated snapshots representing the billing schedule. Cannot be updated or deleted once generated. |
| **Student Fee Assignment History** | Create | Never Delete | None | Audit history recording assignment revisions. Immutable and permanent. |
| **Fee Background Job** | Create, Update | Never Delete | None | Execution logs of background schedule tasks. Preserved for debugging and auditing. |

---

## 2. Integrity Validation Command

To perform a diagnostic check of the system's fee configurations and detect orphaned records, run:
```bash
node server/scripts/verifyFeeConfigurationIntegrity.js
```
This utility audits active structures, assigns warnings, and outputs a health summary categorizing findings as `PASS`, `WARN`, or `ERROR`.

---

## 3. Database Backup & Restoration Operations

Always backup the database before migrations or major configuration changes.

### A. Partial MySQL Backup (Fee Tables Only)
To dump only the fee-related tables:
```bash
mysqldump -u [username] -p [database_name] \
  academic_years \
  financial_settings \
  fee_heads \
  fee_structures \
  fee_structure_items \
  late_fee_rules \
  student_financial_accounts \
  fee_assignments \
  student_installment_schedules \
  student_fee_assignment_histories \
  fee_background_jobs \
  > fee_module_backup_$(date +%F).sql
```

### B. Complete MySQL Backup
To dump the entire database:
```bash
mysqldump -u [username] -p [database_name] > full_db_backup_$(date +%F).sql
```

### C. Database Restoration
To restore a backup file:
```bash
mysql -u [username] -p [database_name] < full_db_backup_[date].sql
```
