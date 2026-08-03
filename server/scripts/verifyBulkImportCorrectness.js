const path = require('path')
require('dotenv').config({ path: path.join(__dirname, '../.env') })
const { sequelize } = require('../config/db')
const { User, Guardian, Student, StudentGuardian, Class } = require('../models')
const studentController = require('../controllers/studentController')

async function cleanup() {
  console.log('Cleaning up verifyBulkImportCorrectness test records...')
  const testAdmissionNos = ['TEST-V-101', 'TEST-V-102', 'TEST-V-103', 'TEST-V-104']
  const testPhones = ['+919999999801', '+919999999802', '+919999999803']

  const students = await Student.findAll({ where: { admissionNo: testAdmissionNos } })
  const studentIds = students.map(s => s.id)

  if (studentIds.length > 0) {
    await StudentGuardian.destroy({ where: { studentId: studentIds } })
    await Student.destroy({ where: { id: studentIds } })
  }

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

  await User.destroy({ where: { phone: testPhones, role: 'parent' } })
}

function makeResMock() {
  return {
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
}

async function runTest() {
  console.log('============================================================')
  console.log('         VERIFY BULK IMPORT CORRECTNESS AUDIT               ')
  console.log('============================================================\n')

  try {
    const cls = await Class.findOne()
    if (!cls) {
      console.error('ERROR: Run seed first to set up Class/School.')
      process.exit(1)
    }
    const schoolId = cls.schoolId
    const classId = cls.id

    await cleanup()

    // -------------------------------------------------------------------------
    // SCENARIO A: Schema Equality (Single Create vs Bulk Create)
    // -------------------------------------------------------------------------
    console.log('Scenario A: Creating Student via Single vs Bulk paths...')

    // 1. Single Create path
    const reqSingle = {
      user: { role: 'principal', schoolId },
      body: {
        name: 'Single Student',
        admissionNo: 'TEST-V-101',
        classId,
        guardianPhone: '9999999801',
        guardianName: 'Parent Single',
        guardianEmail: 'single@test.com',
        guardianRelation: 'Father'
      }
    }
    const resSingle = makeResMock()
    await studentController.createStudent(reqSingle, resSingle)

    if (resSingle.statusCode !== 201) {
      throw new Error(`Single creation failed with status ${resSingle.statusCode}: ${JSON.stringify(resSingle.jsonData)}`)
    }
    const singleStudentId = resSingle.jsonData.data.id

    // 2. Bulk Create path
    const reqBulk = {
      user: { role: 'principal', schoolId },
      body: {
        students: [
          {
            name: 'Bulk Student',
            admissionNo: 'TEST-V-102',
            classId,
            guardianPhone: '9999999802',
            guardianName: 'Parent Bulk',
            guardianEmail: 'bulk@test.com',
            guardianRelation: 'Mother'
          }
        ]
      }
    }
    const resBulk = makeResMock()
    await studentController.bulkCreateStudents(reqBulk, resBulk)

    if (resBulk.statusCode !== 200) {
      throw new Error(`Bulk creation failed with status ${resBulk.statusCode}`)
    }
    const bulkStudentId = resBulk.jsonData.successes[0].studentId

    // 3. Compare Database Entities
    const userSingle = await User.findOne({ where: { phone: '+919999999801' } })
    const userBulk = await User.findOne({ where: { phone: '+919999999802' } })

    const guardianSingle = await Guardian.findOne({ where: { userId: userSingle.id } })
    const guardianBulk = await Guardian.findOne({ where: { userId: userBulk.id } })

    const linkSingle = await StudentGuardian.findOne({ where: { studentId: singleStudentId, guardianId: guardianSingle.id } })
    const linkBulk = await StudentGuardian.findOne({ where: { studentId: bulkStudentId, guardianId: guardianBulk.id } })

    // Compare User fields
    const compareFields = (objA, objB, fields) => {
      for (const field of fields) {
        const valA = objA[field] === undefined ? 'undefined' : typeof objA[field]
        const valB = objB[field] === undefined ? 'undefined' : typeof objB[field]
        if (valA !== valB) {
          throw new Error(`Schema mismatch on field "${field}": single is ${valA}, bulk is ${valB}`)
        }
      }
    }

    compareFields(userSingle, userBulk, ['name', 'email', 'phone', 'role', 'isActive'])
    compareFields(guardianSingle, guardianBulk, ['name', 'phone', 'email', 'userId', 'isActive'])
    compareFields(linkSingle, linkBulk, ['studentId', 'guardianId', 'relation'])

    console.log('  -> PASS: Single and Bulk creation paths produce identical data schemas.\n')

    // -------------------------------------------------------------------------
    // SCENARIO B: Sibling Reuse (Reusing User and Guardian across paths)
    // -------------------------------------------------------------------------
    console.log('Scenario B: Verifying Sibling parent/guardian reuse...')

    // 1. Create Student C via Single path
    const reqC = {
      user: { role: 'principal', schoolId },
      body: {
        name: 'Student C Sibling',
        admissionNo: 'TEST-V-103',
        classId,
        guardianPhone: '9999999803',
        guardianName: 'Parent Sibling',
        guardianEmail: 'sibling@test.com',
        guardianRelation: 'Father'
      }
    }
    const resC = makeResMock()
    await studentController.createStudent(reqC, resC)
    if (resC.statusCode !== 201) throw new Error('Failed to create Student C')

    // Capture count before bulk sibling import
    const userCountBefore = await User.count({ where: { phone: '+919999999803' } })
    const guardianCountBefore = await Guardian.count({ where: { phone: '+919999999803' } })
    const linkCountBefore = await StudentGuardian.count({
      include: [{ model: Guardian, where: { phone: '+919999999803' } }]
    })

    // 2. Create Student D via Bulk path with same parent phone
    const reqD = {
      user: { role: 'principal', schoolId },
      body: {
        students: [
          {
            name: 'Student D Sibling',
            admissionNo: 'TEST-V-104',
            classId,
            guardianPhone: '9999999803',
            guardianName: 'Parent Sibling',
            guardianEmail: 'sibling@test.com',
            guardianRelation: 'Father'
          }
        ]
      }
    }
    const resD = makeResMock()
    await studentController.bulkCreateStudents(reqD, resD)
    if (resD.statusCode !== 200) throw new Error('Failed to create Student D')

    // Capture counts after
    const userCountAfter = await User.count({ where: { phone: '+919999999803' } })
    const guardianCountAfter = await Guardian.count({ where: { phone: '+919999999803' } })
    const linkCountAfter = await StudentGuardian.count({
      include: [{ model: Guardian, where: { phone: '+919999999803' } }]
    })

    // Assert counts
    if (userCountBefore !== 1 || userCountAfter !== 1) {
      throw new Error(`Expected User count to remain 1, got before: ${userCountBefore}, after: ${userCountAfter}`)
    }
    if (guardianCountBefore !== 1 || guardianCountAfter !== 1) {
      throw new Error(`Expected Guardian count to remain 1, got before: ${guardianCountBefore}, after: ${guardianCountAfter}`)
    }
    if (linkCountBefore !== 1 || linkCountAfter !== 2) {
      throw new Error(`Expected StudentGuardian links to increase from 1 to 2, got before: ${linkCountBefore}, after: ${linkCountAfter}`)
    }

    console.log('  -> PASS: Sibling parent user and guardian profile successfully reused.');
    console.log('  -> PASS: User count: 1, Guardian count: 1, StudentGuardian links: 2.\n')

    await cleanup()
    console.log('============================================================')
    console.log('         BULK IMPORT CORRECTNESS AUDIT PASSED               ')
    console.log('============================================================')
    process.exit(0)
  } catch (error) {
    console.error('VERIFICATION RUN FAILED:', error)
    await cleanup()
    process.exit(1)
  }
}

runTest()
