const path = require('path')
require('dotenv').config({ path: path.join(__dirname, '../.env') })
const { sequelize } = require('../config/db')
const { User, Guardian, Student, StudentGuardian, Class } = require('../models')
const studentProvisioningService = require('../services/studentProvisioningService')
const studentController = require('../controllers/studentController')

async function cleanup() {
  console.log('Cleaning up test records...')
  const testAdmissionNos = ['TEST-B-101', 'TEST-B-102', 'TEST-B-103', 'TEST-B-104']
  const testPhones = ['+919999999901', '+919999999902', '+919999999903']

  // Find students to get their IDs
  const students = await Student.findAll({
    where: { admissionNo: testAdmissionNos }
  })
  const studentIds = students.map(s => s.id)

  if (studentIds.length > 0) {
    // Delete links
    await StudentGuardian.destroy({ where: { studentId: studentIds } })
    // Delete students
    await Student.destroy({ where: { id: studentIds } })
  }

  // Find guardians/users
  const guardians = await Guardian.findAll({ where: { phone: testPhones } })
  const guardianIds = guardians.map(g => g.id)
  const userIds = guardians.map(g => g.userId).filter(Boolean)

  if (guardianIds.length > 0) {
    await StudentGuardian.destroy({ where: { guardianId: guardianIds } })
    await Guardian.destroy({ where: { id: guardianIds } })
  }

  if (userIds.length > 0) {
    await User.destroy({ where: { id: userIds } })
  }

  // Also destroy users directly by phone
  await User.destroy({ where: { phone: testPhones, role: 'parent' } })
}

async function runTests() {
  console.log('============================================================')
  console.log('      RUNNING BULK IMPORT HARDENING INTEGRATION TESTS        ')
  console.log('============================================================\n')

  try {
    // Extract dynamic schoolId and classId
    const cls = await Class.findOne()
    if (!cls) {
      console.error('ERROR: No class found in the database. Please run npm run seed first.')
      process.exit(1)
    }
    const schoolId = cls.schoolId
    const classId = cls.id
    console.log(`Using School ID: ${schoolId}, Class ID: ${classId} for testing.\n`)

    await cleanup()

    // -------------------------------------------------------------------------
    // TEST 1: validateStudentPayload
    // -------------------------------------------------------------------------
    console.log('Test 1: validateStudentPayload validation rules...')
    
    // Valid payload
    const val1 = await studentProvisioningService.validateStudentPayload({
      name: 'Rohan Sharma',
      admissionNo: 'TEST-B-101',
      classId,
      guardianPhone: '9999999901',
      guardianName: 'Aman Sharma',
      guardianEmail: 'aman@test.com'
    }, schoolId)
    if (!val1.isValid) throw new Error('Expected val1 to be valid')
    if (val1.normalized.guardianPhone !== '+919999999901') throw new Error('Expected normalized phone to be +919999999901')

    // Invalid phone
    const val2 = await studentProvisioningService.validateStudentPayload({
      name: 'Rohan Sharma',
      admissionNo: 'TEST-B-101',
      classId,
      guardianPhone: 'invalid-phone',
      guardianName: 'Aman Sharma'
    }, schoolId)
    if (val2.isValid) throw new Error('Expected val2 to be invalid due to phone format')
    const phoneErr = val2.errors.find(e => e.field === 'guardianPhone')
    if (!phoneErr) throw new Error('Expected guardianPhone error')

    // Invalid email
    const val3 = await studentProvisioningService.validateStudentPayload({
      name: 'Rohan Sharma',
      admissionNo: 'TEST-B-101',
      classId,
      guardianPhone: '9999999901',
      guardianName: 'Aman Sharma',
      guardianEmail: 'invalid-email'
    }, schoolId)
    if (val3.isValid) throw new Error('Expected val3 to be invalid due to email format')
    const emailErr = val3.errors.find(e => e.field === 'guardianEmail')
    if (!emailErr) throw new Error('Expected guardianEmail error')

    console.log('  -> PASS: Validation rules behaving correctly.')

    // -------------------------------------------------------------------------
    // TEST 2: previewProvisionStudent
    // -------------------------------------------------------------------------
    console.log('\nTest 2: previewProvisionStudent resource planner...')

    const batch = [
      {
        name: 'Sibling One',
        admissionNo: 'TEST-B-101',
        classId,
        guardianPhone: '9999999901',
        guardianName: 'Parent One',
        guardianEmail: 'parentone@test.com'
      },
      {
        name: 'Sibling Two',
        admissionNo: 'TEST-B-102',
        classId,
        guardianPhone: '9999999901',
        guardianName: 'Parent One',
        guardianEmail: 'parentone@test.com'
      },
      {
        name: 'Unique Child',
        admissionNo: 'TEST-B-103',
        classId,
        guardianPhone: '9999999902',
        guardianName: 'Parent Two'
      }
    ]

    const preview = await studentProvisioningService.previewProvisionStudent(batch, schoolId)
    
    // Assert counts
    if (preview.studentsToCreate !== 3) throw new Error(`Expected 3 students to create, got ${preview.studentsToCreate}`)
    if (preview.parentUsersToCreate !== 2) throw new Error(`Expected 2 parent users to create, got ${preview.parentUsersToCreate}`)
    if (preview.guardiansToCreate !== 2) throw new Error(`Expected 2 guardians to create, got ${preview.guardiansToCreate}`)
    if (preview.siblingLinksToCreate !== 1) throw new Error(`Expected 1 sibling link to create, got ${preview.siblingLinksToCreate}`)
    if (preview.validationErrors.length !== 0) throw new Error(`Expected 0 validation errors, got ${preview.validationErrors.length}`)

    console.log('  -> PASS: Preview mode planning correct counts.')

    // -------------------------------------------------------------------------
    // TEST 3: provisionStudent (transaction safety and sibling mapping)
    // -------------------------------------------------------------------------
    console.log('\nTest 3: provisionStudent transactional provisioning & sibling mapping...')

    const t1 = await sequelize.transaction()
    let st1
    try {
      st1 = await studentProvisioningService.provisionStudent(batch[0], { schoolId, transaction: t1 })
      await t1.commit()
    } catch (e) {
      await t1.rollback()
      throw e
    }

    // Verify database record creation
    const dbStudent = await Student.findOne({ where: { id: st1.id } })
    if (!dbStudent) throw new Error('Student was not created in database')
    const dbUser = await User.findOne({ where: { phone: '+919999999901', role: 'parent' } })
    if (!dbUser) throw new Error('Parent User was not created')
    const dbGuardian = await Guardian.findOne({ where: { userId: dbUser.id } })
    if (!dbGuardian) throw new Error('Guardian profile was not created')
    const dbLink = await StudentGuardian.findOne({ where: { studentId: st1.id, guardianId: dbGuardian.id } })
    if (!dbLink) throw new Error('StudentGuardian link was not created')

    // Provision sibling in second transaction, should REUSE parent User and Guardian
    const t2 = await sequelize.transaction()
    let st2
    try {
      st2 = await studentProvisioningService.provisionStudent(batch[1], { schoolId, transaction: t2 })
      await t2.commit()
    } catch (e) {
      await t2.rollback()
      throw e
    }

    // Verify parent user and guardian reuse
    const dbStudent2 = await Student.findOne({ where: { id: st2.id } })
    const dbUser2 = await User.findOne({ where: { phone: '+919999999901', role: 'parent' } })
    const dbGuardian2 = await Guardian.findOne({ where: { userId: dbUser2.id } })
    const dbLink2 = await StudentGuardian.findOne({ where: { studentId: st2.id, guardianId: dbGuardian2.id } })

    if (dbUser.id !== dbUser2.id) throw new Error('Expected same parent User ID for siblings')
    if (dbGuardian.id !== dbGuardian2.id) throw new Error('Expected same Guardian ID for siblings')
    if (!dbLink2) throw new Error('Expected sibling link to be created')

    console.log('  -> PASS: Transaction commits and sibling mapping successful.')

    // -------------------------------------------------------------------------
    // TEST 4: Controller endpoints (bulkCreateStudents and previewBulkImport)
    // -------------------------------------------------------------------------
    console.log('\nTest 4: Controller endpoints integration...')

    const reqMock = {
      user: { role: 'principal', schoolId },
      body: {
        students: [
          // Sibling already created above, should reuse
          {
            name: 'Sibling Three',
            admissionNo: 'TEST-B-104',
            classId,
            guardianPhone: '9999999901',
            guardianName: 'Parent One'
          },
          // Invalid row
          {
            name: 'Invalid Row',
            admissionNo: '', // invalid
            classId,
            guardianPhone: 'invalid',
            guardianName: ''
          }
        ]
      }
    }

    const resMock = {
      statusCode: null,
      jsonData: null,
      status(code) {
        this.statusCode = code
        return this
      },
      json(data) {
        this.jsonData = data
        return this
      }
    }

    await studentController.bulkCreateStudents(reqMock, resMock)

    if (resMock.statusCode !== 200) throw new Error(`Expected bulk status 200, got ${resMock.statusCode}`)
    const result = resMock.jsonData
    if (!result.success) throw new Error('Expected success: true')
    if (result.successCount !== 1) throw new Error(`Expected 1 success, got ${result.successCount}`)
    if (result.failedCount !== 1) throw new Error(`Expected 1 failure, got ${result.failedCount}`)
    
    // Verify sibling link and new student exist
    const siblingThree = await Student.findOne({ where: { admissionNo: 'TEST-B-104' } })
    if (!siblingThree) throw new Error('Sibling Three student was not created')
    const linkThree = await StudentGuardian.findOne({ where: { studentId: siblingThree.id, guardianId: dbGuardian.id } })
    if (!linkThree) throw new Error('Sibling Three not linked to existing guardian')

    // Verify invalid row student was not created
    const invalidStudent = await Student.findOne({ where: { name: 'Invalid Row' } })
    if (invalidStudent) throw new Error('Invalid student row was created despite failure')

    console.log('  -> PASS: Controller handles transaction-per-row and rollback correctly.')

    await cleanup()
    console.log('\n============================================================')
    console.log('                ALL INTEGRATION TESTS PASSED                ')
    console.log('============================================================')
    process.exit(0)

  } catch (error) {
    console.error('\nTEST RUN FAILED:', error)
    await cleanup()
    process.exit(1)
  }
}

runTests()
