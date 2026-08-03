require('dotenv').config({ path: require('path').join(__dirname, '../.env') })
const axios = require('axios')
const { sequelize } = require('../config/db')
const { Student, StudentGuardian, Guardian, User } = require('../models')

const BASE_URL = 'http://localhost:5000/api'

async function runTest() {
  console.log('--- STARTING RETRIEVAL API OVERRIDES TEST ---')
  
  // 1. Authenticate as superadmin
  let adminHeaders
  try {
    const loginRes = await axios.post(`${BASE_URL}/auth/login`, {
      email: 'admin@shikshalaya.in',
      password: 'Admin@123'
    })
    const token = loginRes.data.token
    adminHeaders = { headers: { Authorization: `Bearer ${token}` } }
    console.log('Successfully logged in as Superadmin.')
  } catch (err) {
    console.error('Superadmin login failed. Make sure the local server is running on port 5000.')
    process.exit(1)
  }

  // 2. Setup out-of-sync test data
  let student, parentUser, guardian
  try {
    // Clean up first
    await StudentGuardian.destroy({ where: {} })
    await Guardian.destroy({ where: { phone: '+919900000100' } })
    await User.destroy({ where: { phone: '+919900000100' } })
    await Student.destroy({ where: { name: 'OverrideTestStudent' } })

    parentUser = await User.create({
      name: 'TestParent',
      phone: '+919900000100',
      email: 'source_truth@test.com',
      role: 'parent',
      password: 'Password@123',
      isActive: true
    })

    guardian = await Guardian.create({
      userId: parentUser.id,
      name: 'TestParent',
      phone: '+919900000100',
      email: 'source_truth@test.com'
    })

    student = await Student.create({
      schoolId: 1,
      admissionNo: 'OVERRIDE-01',
      name: 'OverrideTestStudent',
      guardianName: 'StaleName',
      guardianPhone: '+919900000999',
      guardianEmail: 'stale_email@test.com'
    })

    await StudentGuardian.create({
      studentId: student.id,
      guardianId: guardian.id,
      relation: 'Mother',
      isPrimary: true
    })

    console.log('Test data created. Student has stale denormalized columns in DB.')
  } catch (err) {
    console.error('Test setup failed:', err)
    process.exit(1)
  }

  // 3. Test GET /api/students/:id
  try {
    const getOneRes = await axios.get(`${BASE_URL}/students/${student.id}`, adminHeaders)
    const returnedData = getOneRes.data.data

    console.log('\n--- VERIFYING GET /api/students/:id ---')
    console.log(`Returned guardianName:  Expected="TestParent", Actual="${returnedData.guardianName}"`)
    console.log(`Returned guardianPhone: Expected="+919900000100", Actual="${returnedData.guardianPhone}"`)
    console.log(`Returned guardianEmail: Expected="source_truth@test.com", Actual="${returnedData.guardianEmail}"`)
    console.log(`Returned guardianRelation: Expected="Mother", Actual="${returnedData.guardianRelation}"`)

    if (returnedData.guardianName !== 'TestParent' ||
        returnedData.guardianPhone !== '+919900000100' ||
        returnedData.guardianEmail !== 'source_truth@test.com' ||
        returnedData.guardianRelation !== 'Mother') {
      throw new Error('FAILED: GET /api/students/:id did not override denormalized columns with linked table values!')
    }
    console.log('Passed: GET /api/students/:id overrides successfully.')
  } catch (err) {
    console.error(err.message)
    process.exit(1)
  }

  // 4. Test GET /api/students
  try {
    const getListRes = await axios.get(`${BASE_URL}/students?search=OverrideTestStudent`, adminHeaders)
    const returnedData = getListRes.data.data.find(s => s.id === student.id)

    console.log('\n--- VERIFYING GET /api/students ---')
    console.log(`Returned guardianName:  Expected="TestParent", Actual="${returnedData.guardianName}"`)
    console.log(`Returned guardianPhone: Expected="+919900000100", Actual="${returnedData.guardianPhone}"`)
    console.log(`Returned guardianEmail: Expected="source_truth@test.com", Actual="${returnedData.guardianEmail}"`)

    if (!returnedData ||
        returnedData.guardianName !== 'TestParent' ||
        returnedData.guardianPhone !== '+919900000100' ||
        returnedData.guardianEmail !== 'source_truth@test.com') {
      throw new Error('FAILED: GET /api/students did not override denormalized columns with linked table values!')
    }
    console.log('Passed: GET /api/students overrides successfully.')
  } catch (err) {
    console.error(err.message)
    process.exit(1)
  }

  // Clean up
  try {
    await StudentGuardian.destroy({ where: { studentId: student.id } })
    await Guardian.destroy({ where: { id: guardian.id } })
    await User.destroy({ where: { id: parentUser.id } })
    await Student.destroy({ where: { id: student.id } })
    console.log('\nCleanup completed.')
  } catch (err) {
    console.error('Cleanup failed:', err)
  }

  console.log('--- ALL OVERRIDE TESTS PASSED SUCCESSFULLY ---')
  process.exit(0)
}

runTest()
