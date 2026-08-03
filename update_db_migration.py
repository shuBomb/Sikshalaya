import re

with open('server/config/db.js', 'r') as f:
    content = f.read()

migration_code = """
        const feeLedgerInfo = await queryInterface.describeTable('student_fee_ledgers').catch(() => null);
        if (feeLedgerInfo) {
          if (!feeLedgerInfo.totalPrincipalDue) await sequelize.query("ALTER TABLE student_fee_ledgers ADD COLUMN totalPrincipalDue DECIMAL(12,2) NOT NULL DEFAULT 0.00");
          if (!feeLedgerInfo.totalPrincipalPaid) await sequelize.query("ALTER TABLE student_fee_ledgers ADD COLUMN totalPrincipalPaid DECIMAL(12,2) NOT NULL DEFAULT 0.00");
          if (!feeLedgerInfo.totalPrincipalOutstanding) await sequelize.query("ALTER TABLE student_fee_ledgers ADD COLUMN totalPrincipalOutstanding DECIMAL(12,2) NOT NULL DEFAULT 0.00");
          if (!feeLedgerInfo.grandTotalOutstanding) await sequelize.query("ALTER TABLE student_fee_ledgers ADD COLUMN grandTotalOutstanding DECIMAL(12,2) NOT NULL DEFAULT 0.00");
        }

        const feeScheduleInfo = await queryInterface.describeTable('student_installment_schedules').catch(() => null);
        if (feeScheduleInfo) {
          if (!feeScheduleInfo.accruedLateFee) await sequelize.query("ALTER TABLE student_installment_schedules ADD COLUMN accruedLateFee DECIMAL(12,2) NOT NULL DEFAULT 0.00");
          if (!feeScheduleInfo.lateFeeCalculatedAt) await sequelize.query("ALTER TABLE student_installment_schedules ADD COLUMN lateFeeCalculatedAt DATETIME NULL");
        }

        const feeAllocInfo = await queryInterface.describeTable('fee_payment_allocations').catch(() => null);
        if (feeAllocInfo) {
          if (!feeAllocInfo.principalComponent) await sequelize.query("ALTER TABLE fee_payment_allocations ADD COLUMN principalComponent DECIMAL(12,2) NOT NULL DEFAULT 0.00");
          if (!feeAllocInfo.lateFeeComponent) await sequelize.query("ALTER TABLE fee_payment_allocations ADD COLUMN lateFeeComponent DECIMAL(12,2) NOT NULL DEFAULT 0.00");
        }
"""

target = "const updatedTableInfo = await queryInterface.describeTable('users')"

if target in content:
    content = content.replace(target, migration_code + "\n        " + target)
    with open('server/config/db.js', 'w') as f:
        f.write(content)
    print("Updated db.js migration")
else:
    print("Could not find migration target in db.js")
