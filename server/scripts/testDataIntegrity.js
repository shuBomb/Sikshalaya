require('dotenv').config({ path: require('path').join(__dirname, '../.env') })
const axios = require('axios')
const { User, Guardian, StudentGuardian } = require('../models')

const BASE_URL = 'http://localhost:5000/api'
const SUPERADMIN_EMAIL = 'admin@shikshalaya.in'
const SUPERADMIN_PASSWORD = 'Admin@123'
const STUDENT_ID = 4 // Anjali Nair

async function runTests() {
  console.log('--- STARTING PHASE 2.5 DATA INTEGRITY & AUTHORIZATION TESTS ---')

  let adminToken = ''
  let parentAToken = ''
  let parentBToken = ''

  // Pre-requisite: login as superadmin to get token
  try {
    const adminRes = await axios.post(`${BASE_URL}/auth/login`, {
      email: SUPERADMIN_EMAIL,
      password: SUPERADMIN_PASSWORD
    })
    adminToken = adminRes.data.token
    console.log('Successfully logged in as Superadmin.')
  } catch (err) {
    console.error('Superadmin login failed. Ensure server is running and seeded:', err.message)
    process.exit(1)
  }

  // 1. Initial State Setup
  // Ensure student 4 is active and has guardianPhone = 9999999999 in DB
  console.log('\n--- TEST 1: Initial State (Parent A = 9999999999) ---')
  try {
    // Force set student 4's guardian details in DB to clean state
    const adminHeaders = { headers: { Authorization: `Bearer ${adminToken}` } }
    await axios.put(`${BASE_URL}/students/${STUDENT_ID}`, {
      guardianPhone: '9999999999',
      guardianName: 'Parent A',
      guardianEmail: 'parenta@test.com',
      guardianRelation: 'Mother',
      isActive: true
    }, adminHeaders)

    // Authenticate Parent A
    const sendRes = await axios.post(`${BASE_URL}/auth/parent/send-otp`, { phone: '9999999999' })
    const otp = sendRes.data.otp
    const verifyRes = await axios.post(`${BASE_URL}/auth/parent/verify-otp`, { phone: '9999999999', otp })
    parentAToken = verifyRes.data.token

    // GET /me for Parent A
    const meRes = await axios.get(`${BASE_URL}/auth/parent/me`, {
      headers: { Authorization: `Bearer ${parentAToken}` }
    })
    console.log('Parent A children length:', meRes.data.children.length)
    if (meRes.data.children.length !== 1 || meRes.data.children[0].id !== STUDENT_ID) {
      throw new Error('Test 1 Failed: Parent A does not have exactly student 4 in children list.')
    }
    console.log('Test 1 Passed: Parent A sees Anjali Nair.')
  } catch (err) {
    console.error('Test 1 failed:', err.response ? err.response.data : err.message)
    process.exit(1)
  }

  // 2. Guardian Reassignment
  console.log('\n--- TEST 2: Guardian Reassignment (9999999999 -> 8888888888) ---')
  try {
    const adminHeaders = { headers: { Authorization: `Bearer ${adminToken}` } }
    // PUT /api/students/4 with new guardian phone
    const putRes = await axios.put(`${BASE_URL}/students/${STUDENT_ID}`, {
      guardianPhone: '8888888888',
      guardianName: 'Parent B',
      guardianEmail: 'parentb@test.com',
      guardianRelation: 'Father'
    }, adminHeaders)
    console.log('Student updated successfully via PUT API.')

    // A. Verify Parent A (Old Guardian) visibility & access
    const meARes = await axios.get(`${BASE_URL}/auth/parent/me`, {
      headers: { Authorization: `Bearer ${parentAToken}` }
    })
    console.log('Parent A children list length (Expected 0):', meARes.data.children.length)
    console.log('Parent A hasChildren (Expected false):', meARes.data.hasChildren)
    if (meARes.data.children.length !== 0 || meARes.data.hasChildren !== false) {
      throw new Error('Test 2A Failed: Old parent still sees child.')
    }

    // Attempt dashboard query as Parent A
    try {
      await axios.get(`${BASE_URL}/parent/child/${STUDENT_ID}/dashboard`, {
        headers: { Authorization: `Bearer ${parentAToken}` }
      })
      throw new Error('Test 2A Failed: Parent A was allowed access to Student 4 dashboard (Expected 403)')
    } catch (err) {
      if (err.response && err.response.status === 403) {
        console.log('Parent A dashboard query correctly rejected with 403.')
      } else {
        throw err
      }
    }

    // B. Verify Parent B (New Guardian) visibility & access
    // Authenticate Parent B
    const sendB = await axios.post(`${BASE_URL}/auth/parent/send-otp`, { phone: '8888888888' })
    const otpB = sendB.data.otp
    const verifyB = await axios.post(`${BASE_URL}/auth/parent/verify-otp`, { phone: '8888888888', otp: otpB })
    parentBToken = verifyB.data.token

    const meBRes = await axios.get(`${BASE_URL}/auth/parent/me`, {
      headers: { Authorization: `Bearer ${parentBToken}` }
    })
    console.log('Parent B children list length (Expected 1):', meBRes.data.children.length)
    console.log('Parent B hasChildren (Expected true):', meBRes.data.hasChildren)
    if (meBRes.data.children.length !== 1 || meBRes.data.children[0].id !== STUDENT_ID) {
      throw new Error('Test 2B Failed: Parent B does not see Student 4.')
    }

    // Query dashboard as Parent B
    const dashRes = await axios.get(`${BASE_URL}/parent/child/${STUDENT_ID}/dashboard`, {
      headers: { Authorization: `Bearer ${parentBToken}` }
    })
    console.log('Parent B dashboard query status (Expected 200):', dashRes.status)
    if (dashRes.status !== 200) {
      throw new Error('Test 2B Failed: Parent B dashboard query failed.')
    }
    console.log('Test 2 Passed: Guardian reassignment updates access lists and enforces isolation gates.')
  } catch (err) {
    console.error('Test 2 failed:', err.response ? err.response.data : err.message)
    process.exit(1)
  }

  // 3. Deactivate Student
  console.log('\n--- TEST 3: Student Deactivation (Anjali Nair isActive = false) ---')
  try {
    const adminHeaders = { headers: { Authorization: `Bearer ${adminToken}` } }
    // DELETE /api/students/4 -> sets isActive to false
    await axios.delete(`${BASE_URL}/students/${STUDENT_ID}`, adminHeaders)
    console.log('Student 4 deactivated successfully via DELETE API.')

    // Parent B /me visibility check
    const meBRes = await axios.get(`${BASE_URL}/auth/parent/me`, {
      headers: { Authorization: `Bearer ${parentBToken}` }
    })
    console.log('Parent B children list length for inactive student (Expected 0):', meBRes.data.children.length)
    console.log('Parent B hasChildren for inactive student (Expected false):', meBRes.data.hasChildren)
    if (meBRes.data.children.length !== 0 || meBRes.data.hasChildren !== false) {
      throw new Error('Test 3 Failed: Parent B still sees inactive student.')
    }

    // Parent B dashboard query check
    try {
      await axios.get(`${BASE_URL}/parent/child/${STUDENT_ID}/dashboard`, {
        headers: { Authorization: `Bearer ${parentBToken}` }
      })
      throw new Error('Test 3 Failed: Parent B was allowed access to inactive student dashboard (Expected 403)')
    } catch (err) {
      if (err.response && err.response.status === 403) {
        console.log('Parent B dashboard query for inactive student correctly rejected with 403.')
      } else {
        throw err
      }
    }
    console.log('Test 3 Passed: Inactive students are hidden and blocked from parent access.')
  } catch (err) {
    console.error('Test 3 failed:', err.response ? err.response.data : err.message)
    process.exit(1)
  }

  // 4. One-Way Phone Synchronization Hook
  console.log('\n--- TEST 4: One-way Hook Synchronization (User -> Guardian) ---')
  try {
    // Fetch User and Guardian associated with Parent B
    const userB = await User.findOne({ where: { role: 'parent', phone: '+918888888888' } })
    if (!userB) {
      throw new Error('Test 4 Failed: Could not locate Parent B user in database.')
    }

    console.log('Updating Parent B phone number in User record to +917777777777...')
    await userB.update({ phone: '+917777777777' })

    // Query Guardian directly to check if phone is updated
    const guardianB = await Guardian.findOne({ where: { userId: userB.id } })
    console.log('Guardian phone updated to:', guardianB.phone)
    if (guardianB.phone !== '+917777777777') {
      throw new Error('Test 4 Failed: Guardian phone was not synchronized with User phone update.')
    }

    console.log('Test 4 Passed: User phone change successfully synchronized to Guardian profile via hook.')
  } catch (err) {
    console.error('Test 4 failed:', err.message)
    process.exit(1)
  }

  console.log('\n--- ALL DATA INTEGRITY & AUTHORIZATION TESTS PASSED SUCCESSFULLY ---')
  process.exit(0)
}

runTests()
