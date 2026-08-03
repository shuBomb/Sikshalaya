require('dotenv').config({ path: require('path').join(__dirname, '../.env') })
const { connectDB, sequelize } = require('../config/db')
const {
  AcademicYear,
  FinancialSettings,
  FeeHead,
  FeeStructure,
  FeeStructureItem,
  Class,
  Student,
  StudentFinancialAccount,
  FeeAssignment,
  School,
  User
} = require('../models')
const feeBackgroundService = require('../services/feeBackgroundService')

async function runSeed() {
  console.log('🌱 Starting Phase 1 Fee Seeding Script...')
  await connectDB()

  // Find or create default school
  let school = await School.findOne()
  if (!school) {
    school = await School.create({
      name: 'Delhi Public School, Sector 45',
      city: 'Gurugram',
      state: 'Haryana',
      addressLine1: '123 School Road',
      board: 'CBSE',
      plan: 'Enterprise',
      status: 'active',
      email: 'info@gurugram.dps.edu.in'
    })
    console.log(`Created default school: ${school.name}`)
  }
  const schoolId = school.id

  // Find or create principal user for audits
  let principal = await User.findOne({ where: { schoolId, role: 'principal' } })
  if (!principal) {
    principal = await User.create({
      name: 'Dr. Principal Gurugram',
      email: 'principal.gurugram@shikshalaya.in',
      password: 'Principal@123',
      role: 'principal',
      schoolId
    })
    await school.update({ principalId: principal.id })
    console.log(`Created principal user: ${principal.email}`)
  }

  const transaction = await sequelize.transaction()
  try {
    // 1. Create ACTIVE Academic Year
    let academicYear = await AcademicYear.findOne({
      where: { schoolId, status: 'ACTIVE' },
      transaction
    })
    if (!academicYear) {
      academicYear = await AcademicYear.create({
        schoolId,
        name: '2026-27',
        startDate: '2026-04-01',
        endDate: '2027-03-31',
        status: 'ACTIVE',
        createdBy: principal.id
      }, { transaction })
      console.log(`Created Academic Year: ${academicYear.name}`)
    }

    // 2. Financial Settings
    let settings = await FinancialSettings.findOne({ where: { schoolId }, transaction })
    if (!settings) {
      settings = await FinancialSettings.create({
        schoolId,
        receiptPrefix: 'DPS',
        receiptFormat: 'DPS/[YEAR]/[SEQ]',
        currency: 'INR',
        timezone: 'Asia/Kolkata',
        taxEnabled: false,
        taxRate: 0.00,
        decimalPrecision: 2,
        createdBy: principal.id
      }, { transaction })
      console.log('Created Financial Settings')
    }

    // 3. Ten Realistic Fee Heads
    const feeHeadsConfig = [
      { name: 'Admission Fee', classification: 'MANDATORY', recurrence: 'ONE_TIME', displayOrder: 1 },
      { name: 'Tuition Fee', classification: 'MANDATORY', recurrence: 'RECURRING', displayOrder: 2 },
      { name: 'Annual Fee', classification: 'MANDATORY', recurrence: 'ONE_TIME', displayOrder: 3 },
      { name: 'Exam Fee', classification: 'MANDATORY', recurrence: 'RECURRING', displayOrder: 4 },
      { name: 'Library Fee', classification: 'OPTIONAL', recurrence: 'RECURRING', displayOrder: 5 },
      { name: 'Computer Fee', classification: 'OPTIONAL', recurrence: 'RECURRING', displayOrder: 6 },
      { name: 'Science Lab Fee', classification: 'OPTIONAL', recurrence: 'RECURRING', displayOrder: 7 },
      { name: 'Sports Fee', classification: 'MANDATORY', recurrence: 'RECURRING', displayOrder: 8 },
      { name: 'Smart Class Fee', classification: 'MANDATORY', recurrence: 'RECURRING', displayOrder: 9 },
      { name: 'Transport Fee', classification: 'OPTIONAL', recurrence: 'RECURRING', displayOrder: 10 }
    ]

    const seededHeads = []
    for (const headDef of feeHeadsConfig) {
      let head = await FeeHead.findOne({
        where: { schoolId, name: headDef.name },
        transaction
      })
      if (!head) {
        head = await FeeHead.create({
          ...headDef,
          schoolId,
          status: 'ACTIVE',
          createdBy: principal.id
        }, { transaction })
      }
      seededHeads.push(head)
    }
    console.log(`Seeded ${seededHeads.length} Fee Heads`)

    // 4. Create Active Fee Structure
    const structureName = 'Grade 10 General Fee Structure'
    let structure = await FeeStructure.findOne({
      where: { schoolId, academicYearId: academicYear.id, name: structureName, status: 'ACTIVE' },
      transaction
    })

    if (!structure) {
      const draftStructure = await FeeStructure.create({
        schoolId,
        academicYearId: academicYear.id,
        name: structureName,
        version: 1,
        effectiveFrom: '2026-04-01',
        effectiveTo: '2027-03-31',
        status: 'DRAFT',
        installmentSchedule: [
          { sequence: 1, name: 'Quarter 1 - Admission', percentage: 40, dueDate: '2026-04-10' },
          { sequence: 2, name: 'Quarter 2 - Mid Term', percentage: 20, dueDate: '2026-07-10' },
          { sequence: 3, name: 'Quarter 3 - Post Autumn', percentage: 20, dueDate: '2026-10-10' },
          { sequence: 4, name: 'Quarter 4 - Final Term', percentage: 20, dueDate: '2027-01-10' }
        ],
        createdBy: principal.id
      }, { transaction })

      // Create Structure Items with standard amounts
      const amounts = {
        'Admission Fee': 5000.00,
        'Tuition Fee': 24000.00,
        'Annual Fee': 12000.00,
        'Exam Fee': 4000.00,
        'Library Fee': 2000.00,
        'Computer Fee': 3000.00,
        'Science Lab Fee': 2000.00,
        'Sports Fee': 1500.00,
        'Smart Class Fee': 2500.00,
        'Transport Fee': 10000.00
      }

      for (const head of seededHeads) {
        await FeeStructureItem.create({
          feeStructureId: draftStructure.id,
          feeHeadId: head.id,
          amount: amounts[head.name] || 1000.00,
          createdBy: principal.id
        }, { transaction })
      }

      // Promote to ACTIVE
      await draftStructure.update({ status: 'ACTIVE' }, { transaction })
      structure = draftStructure
      console.log(`Created active Fee Structure: ${structure.name} (v${structure.version})`)
    }

    // 5. Find or Create Grade 10 Class
    let cls = await Class.findOne({ where: { schoolId, name: 'Class 10' }, transaction })
    if (!cls) {
      cls = await Class.create({
        schoolId,
        name: 'Class 10',
        section: 'A',
        subjects: ['Maths', 'Science', 'English', 'Social Studies']
      }, { transaction })
      console.log(`Created class: ${cls.name}-${cls.section}`)
    }

    // Create 3 active students if none exist
    let students = await Student.findAll({ where: { classId: cls.id, schoolId }, transaction })
    if (students.length === 0) {
      students = await Student.bulkCreate([
        {
          schoolId,
          name: 'Aarav Sharma',
          classId: cls.id,
          section: cls.section,
          rollNo: 1,
          gender: 'male',
          admissionNo: 'DPS/2026/0001',
          guardianName: 'Amit Sharma',
          guardianRelation: 'Father',
          guardianPhone: '+919999999901',
          isActive: true
        },
        {
          schoolId,
          name: 'Sneha Patel',
          classId: cls.id,
          section: cls.section,
          rollNo: 2,
          gender: 'female',
          admissionNo: 'DPS/2026/0002',
          guardianName: 'Raj Patel',
          guardianRelation: 'Father',
          guardianPhone: '+919999999902',
          isActive: true
        },
        {
          schoolId,
          name: 'Karthik Iyer',
          classId: cls.id,
          section: cls.section,
          rollNo: 3,
          gender: 'male',
          admissionNo: 'DPS/2026/0003',
          guardianName: 'Suresh Iyer',
          guardianRelation: 'Father',
          guardianPhone: '+919999999903',
          isActive: true
        }
      ], { transaction, returning: true })
      console.log(`Created ${students.length} students in Class 10-A`)
    }

    // Ensure they have financial accounts
    for (const student of students) {
      let account = await StudentFinancialAccount.findOne({ where: { studentId: student.id, schoolId }, transaction })
      if (!account) {
        account = await StudentFinancialAccount.create({
          schoolId,
          studentId: student.id,
          accountNumber: `ACT-${schoolId}-${student.id}`,
          status: 'ACTIVE',
          createdBy: principal.id
        }, { transaction })
        console.log(`Created Financial Account ${account.accountNumber} for student ${student.name}`)
      }
    }

    // 6. Assign Fee Structure to Class
    let assignment = await FeeAssignment.findOne({
      where: {
        schoolId,
        academicYearId: academicYear.id,
        classId: cls.id,
        assignmentType: 'CLASS',
        status: 'ACTIVE'
      },
      transaction
    })

    if (!assignment) {
      assignment = await FeeAssignment.create({
        schoolId,
        academicYearId: academicYear.id,
        feeStructureId: structure.id,
        classId: cls.id,
        assignmentType: 'CLASS',
        status: 'ACTIVE',
        effectiveDate: '2026-04-01',
        remarks: 'Initial Class Assignment via Seeding',
        createdBy: principal.id
      }, { transaction })
      console.log(`Assigned structure to class Class 10`)
    }

    await transaction.commit()

    // Trigger schedule generation synchronously for direct validation
    console.log('⚙️ Triggering schedule generation background engine synchronously...')
    await feeBackgroundService.generateSchedulesForAssignment(assignment.id)
    console.log('✅ Synchronous schedule generation finished.')

    console.log('\n🎉 Phase 1 Fee Seeding Successful!')
  } catch (err) {
    await transaction.rollback()
    console.error('❌ Seeding failed:', err)
    process.exit(1)
  }

  process.exit(0)
}

runSeed()
