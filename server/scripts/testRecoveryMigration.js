const path = require('path')
require('dotenv').config({ path: path.join(__dirname, '../.env') })
const { sequelize } = require('../config/db')
const { Student, User, Guardian, StudentGuardian, Class } = require('../models')
const { execSync } = require('child_process')

async function cleanup() {
  console.log('Cleaning up test recovery migration records...')
  const testAdmissionNos = ['TEST-R-101', 'TEST-R-102', 'TEST-R-103']
  const testPhones = ['+919999999701', '+919999999702', '+919999999703']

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

async function runTestPipeline() {
  console.log('============================================================')
  console.log('         MIGRATION PIPELINE SIMULATION TESTS                ')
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

    // 1. Seed 3 unprovisioned test students
    console.log('1. Seeding 3 unprovisioned test student records...')
    await Student.create({
      name: 'Test Student One',
      admissionNo: 'TEST-R-101',
      schoolId,
      classId,
      guardianName: 'Test Parent One',
      guardianPhone: '9999999701',
      guardianEmail: 'test1@test.com',
      guardianRelation: 'Father',
      isActive: true
    })
    await Student.create({
      name: 'Test Student Two',
      admissionNo: 'TEST-R-102',
      schoolId,
      classId,
      guardianName: 'Test Parent Two',
      guardianPhone: '9999999702',
      guardianEmail: 'test2@test.com',
      guardianRelation: 'Mother',
      isActive: true
    })
    // Sibling of Student Two
    await Student.create({
      name: 'Test Student Three',
      admissionNo: 'TEST-R-103',
      schoolId,
      classId,
      guardianName: 'Test Parent Two',
      guardianPhone: '9999999702',
      guardianEmail: 'test2@test.com',
      guardianRelation: 'Mother',
      isActive: true
    })
    console.log('  -> Seeded.\n')

    // 2. Run verifyProvisioningReadiness
    console.log('2. Running verifyProvisioningReadiness...')
    const readinessOut = execSync('node scripts/verifyProvisioningReadiness.js', { encoding: 'utf8' })
    console.log(readinessOut)

    // 3. Run recoverParentAccounts.js --report
    console.log('3. Running recoverParentAccounts.js --report...')
    const reportOut = execSync('node scripts/recoverParentAccounts.js --report', { encoding: 'utf8' })
    console.log(reportOut)

    // 4. Run recoverParentAccounts.js --execute
    console.log('4. Running recoverParentAccounts.js --execute...')
    const executeOut = execSync('node scripts/recoverParentAccounts.js --execute', { encoding: 'utf8' })
    console.log(executeOut)

    // Assert that the database records exist and sibling is correctly mapped
    console.log('5. Asserting database state matches expected plan...')
    const parentOne = await User.findOne({ where: { phone: '+919999999701' } })
    const parentTwo = await User.findOne({ where: { phone: '+919999999702' } })
    const guardianOne = await Guardian.findOne({ where: { phone: '+919999999701' } })
    const guardianTwo = await Guardian.findOne({ where: { phone: '+919999999702' } })

    if (!parentOne || !parentTwo) throw new Error('Expected Parent Users were not created')
    if (!guardianOne || !guardianTwo) throw new Error('Expected Guardian profiles were not created')

    const linksParentOne = await StudentGuardian.findAll({ where: { guardianId: guardianOne.id } })
    const linksParentTwo = await StudentGuardian.findAll({ where: { guardianId: guardianTwo.id } })

    if (linksParentOne.length !== 1) throw new Error(`Expected 1 link for Parent One, got ${linksParentOne.length}`)
    if (linksParentTwo.length !== 2) throw new Error(`Expected 2 links for Parent Two (sibling reuse), got ${linksParentTwo.length}`)

    console.log('  -> PASS: Database records match. Sibling reuse confirmed.\n')

    // 5. Run verifyProvisioning.js
    console.log('6. Running verifyProvisioning.js...')
    const verifyOut = execSync('node scripts/verifyProvisioning.js', { encoding: 'utf8' })
    console.log(verifyOut)

    await cleanup()
    console.log('============================================================')
    console.log('         MIGRATION PIPELINE SIMULATION PASSED               ')
    console.log('============================================================')
    process.exit(0)

  } catch (error) {
    console.error('\nTEST PIPELINE FAILED:', error.message)
    if (error.stdout) console.error('stdout:', error.stdout)
    if (error.stderr) console.error('stderr:', error.stderr)
    await cleanup()
    process.exit(1)
  }
}

runTestPipeline()
