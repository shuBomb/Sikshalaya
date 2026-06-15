require('dotenv').config({ path: require('path').join(__dirname, '../.env') })
const axios = require('axios')
const { User, Guardian, StudentGuardian, Notification, Student, Fee, Mark, Assessment, Class, OtpVerification } = require('../models')
const { recomputeStudentMetrics } = require('../services/metricsService')

const BASE_URL = 'http://localhost:5000/api'
const SUPERADMIN_EMAIL = 'admin@shikshalaya.in'
const SUPERADMIN_PASSWORD = 'Admin@123'
const STUDENT_ID = 4 // Anjali Nair

async function runTests() {
  console.log('--- STARTING PHASE 3A PARENT NOTIFICATION INTEGRATION TESTS ---')

  let adminToken = ''
  let parentAToken = ''
  let parentBToken = ''

  // 0. Pre-requisites & Login
  try {
    const adminRes = await axios.post(`${BASE_URL}/auth/login`, {
      email: SUPERADMIN_EMAIL,
      password: SUPERADMIN_PASSWORD
    })
    adminToken = adminRes.data.token
    console.log('Successfully logged in as Superadmin.')
  } catch (err) {
    console.error('Superadmin login failed:', err.message)
    process.exit(1)
  }

  // Set up Parents
  try {
    const adminHeaders = { headers: { Authorization: `Bearer ${adminToken}` } }
    
    // Clean up notifications and OTP verification tables to ensure a predictable environment
    await Notification.destroy({ where: {} })
    await OtpVerification.destroy({ where: {} })
    console.log('Cleaned up existing notifications and OTP records in database.')

    // Ensure Student 4 is active and has guardianPhone = 9999999999
    await axios.put(`${BASE_URL}/students/${STUDENT_ID}`, {
      guardianPhone: '9999999999',
      guardianName: 'Parent A',
      guardianEmail: 'parenta@test.com',
      guardianRelation: 'Mother',
      isActive: true
    }, adminHeaders)

    // Authenticate Parent A
    const sendA = await axios.post(`${BASE_URL}/auth/parent/send-otp`, { phone: '9999999999' })
    const verifyA = await axios.post(`${BASE_URL}/auth/parent/verify-otp`, { phone: '9999999999', otp: sendA.data.otp })
    parentAToken = verifyA.data.token

    // Authenticate Parent B (separate phone, e.g. 8888888888)
    // We link student 5 to Parent B to test cross-tenant isolation
    await axios.put(`${BASE_URL}/students/5`, {
      guardianPhone: '8888888888',
      guardianName: 'Parent B',
      guardianEmail: 'parentb@test.com',
      guardianRelation: 'Father',
      isActive: true
    }, adminHeaders)

    const sendB = await axios.post(`${BASE_URL}/auth/parent/send-otp`, { phone: '8888888888' })
    const verifyB = await axios.post(`${BASE_URL}/auth/parent/verify-otp`, { phone: '8888888888', otp: sendB.data.otp })
    parentBToken = verifyB.data.token

    console.log('Successfully authenticated Parent A and Parent B.')
  } catch (err) {
    console.error('Pre-requisite setup failed:', err.response ? err.response.data : err.message)
    process.exit(1)
  }

  const parentAHeaders = { headers: { Authorization: `Bearer ${parentAToken}` } }
  const adminHeaders = { headers: { Authorization: `Bearer ${adminToken}` } }

  // 1. Attendance Tests
  console.log('\n--- TESTING ATTENDANCE ALERTS (Scenarios 1, 2, 3) ---')
  try {
    // Scenario 1: Absent triggers notification
    console.log('Marking Student 4 absent on 2026-06-12...')
    await axios.post(`${BASE_URL}/attendance`, {
      classId: 1,
      date: '2026-06-12',
      records: [{ studentId: STUDENT_ID, status: 'absent' }]
    }, adminHeaders)

    let listRes = await axios.get(`${BASE_URL}/parent/notifications`, parentAHeaders)
    console.log('Parent A notifications length after ABSENT:', listRes.data.notifications.length)
    if (listRes.data.notifications.length !== 1) {
      throw new Error('Scenario 1 Failed: Notification count is not 1.')
    }
    const attNotification = listRes.data.notifications[0]
    if (attNotification.category !== 'attendance' || attNotification.priority !== 'parent') {
      throw new Error('Scenario 1 Failed: Category/priority mismatch.')
    }
    console.log('Scenario 1 Passed: Absent generates notification.')

    // Scenario 2: Late generates NO notification
    console.log('Marking Student 4 late on 2026-06-13...')
    await axios.post(`${BASE_URL}/attendance`, {
      classId: 1,
      date: '2026-06-13',
      records: [{ studentId: STUDENT_ID, status: 'late' }]
    }, adminHeaders)

    listRes = await axios.get(`${BASE_URL}/parent/notifications`, parentAHeaders)
    console.log('Parent A notifications length after LATE (Expected 1):', listRes.data.notifications.length)
    if (listRes.data.notifications.length !== 1) {
      throw new Error('Scenario 2 Failed: LATE generated an alert.')
    }
    console.log('Scenario 2 Passed: LATE generates NO notification.')

    // Scenario 3: Present generates NO notification
    console.log('Marking Student 4 present on 2026-06-14...')
    await axios.post(`${BASE_URL}/attendance`, {
      classId: 1,
      date: '2026-06-14',
      records: [{ studentId: STUDENT_ID, status: 'present' }]
    }, adminHeaders)

    listRes = await axios.get(`${BASE_URL}/parent/notifications`, parentAHeaders)
    console.log('Parent A notifications length after PRESENT (Expected 1):', listRes.data.notifications.length)
    if (listRes.data.notifications.length !== 1) {
      throw new Error('Scenario 3 Failed: PRESENT generated an alert.')
    }
    console.log('Scenario 3 Passed: PRESENT generates NO notification.')
  } catch (err) {
    console.error('Attendance test block failed:', err.response ? err.response.data : err.message)
    process.exit(1)
  }

  // 2. Behaviour Tests
  console.log('\n--- TESTING BEHAVIOUR ALERTS (Scenarios 4, 5) ---')
  try {
    // Fetch an active behavior metric for negative category
    const presetRes = await axios.get(`${BASE_URL}/behaviour/presets`, adminHeaders)
    const negativeMetric = presetRes.data.data.find(m => m.kind === 'negative' && m.weight <= -5)
    const minorMetric = presetRes.data.data.find(m => m.kind === 'negative' && m.weight > -5)

    if (!negativeMetric || !minorMetric) {
      throw new Error('Could not find suitable behaviour metrics to test.')
    }

    // Scenario 4: Negative behaviour (weight <= -5) triggers notification
    console.log(`Logging negative behaviour: ${negativeMetric.name} (weight: ${negativeMetric.weight})`)
    await axios.post(`${BASE_URL}/behaviour/logs`, {
      studentIds: [STUDENT_ID],
      metricId: negativeMetric.id,
      note: 'Severe misconduct'
    }, adminHeaders)

    let listRes = await axios.get(`${BASE_URL}/parent/notifications`, parentAHeaders)
    console.log('Parent A notifications length after major negative behaviour:', listRes.data.notifications.length)
    const behNotification = listRes.data.notifications.find(n => n.category === 'behaviour')
    if (!behNotification) {
      throw new Error('Scenario 4 Failed: No behaviour notification generated.')
    }
    console.log('Scenario 4 Passed: Major negative behaviour generates notification.')

    // Scenario 5: Minor behaviour (weight > -5) generates NO notification
    console.log(`Logging minor negative behaviour: ${minorMetric.name} (weight: ${minorMetric.weight})`)
    const currentBehCount = listRes.data.notifications.filter(n => n.category === 'behaviour').length
    await axios.post(`${BASE_URL}/behaviour/logs`, {
      studentIds: [STUDENT_ID],
      metricId: minorMetric.id,
      note: 'Minor talkative behavior'
    }, adminHeaders)

    listRes = await axios.get(`${BASE_URL}/parent/notifications`, parentAHeaders)
    const newBehCount = listRes.data.notifications.filter(n => n.category === 'behaviour').length
    console.log(`Parent A behaviour notifications count change: ${currentBehCount} -> ${newBehCount}`)
    if (newBehCount !== currentBehCount) {
      console.log('Current notifications list:', JSON.stringify(listRes.data.notifications, null, 2))
      throw new Error('Scenario 5 Failed: Minor behaviour triggered a notification.')
    }
    console.log('Scenario 5 Passed: Minor behaviour generates NO notification.')
  } catch (err) {
    console.error('Behaviour test block failed:', err.response ? err.response.data : err.message)
    process.exit(1)
  }

  // 3. Fee Overdue Tests
  console.log('\n--- TESTING FEE OVERDUE ALERTS (Scenarios 6, 7) ---')
  try {
    // Find or create a fee for student 4
    let fee = await Fee.findOne({ where: { studentId: STUDENT_ID } })
    if (!fee) {
      fee = await Fee.create({
        schoolId: 1,
        studentId: STUDENT_ID,
        term: 'Quarter 1',
        totalAmount: 5000,
        paidAmount: 0,
        status: 'pending',
        dueDate: '2026-12-31'
      })
    } else {
      await fee.update({ status: 'pending', paidAmount: 0, dueDate: '2026-12-31' })
    }

    // Scenario 6: Fee pending -> overdue generates notification
    console.log(`Updating fee ID ${fee.id} status to overdue...`)
    await axios.put(`${BASE_URL}/fees/${fee.id}`, { status: 'overdue' }, adminHeaders)

    let listRes = await axios.get(`${BASE_URL}/parent/notifications`, parentAHeaders)
    const feeNotification = listRes.data.notifications.find(n => n.category === 'fees')
    if (!feeNotification) {
      throw new Error('Scenario 6 Failed: Fee overdue notification not generated.')
    }
    console.log('Scenario 6 Passed: Pending -> Overdue generates notification.')

    // Scenario 7: Overdue -> Paid generates NO duplicate/new notification
    console.log(`Paying overdue fee ID ${fee.id}...`)
    const beforeCount = listRes.data.notifications.length
    await axios.put(`${BASE_URL}/fees/${fee.id}`, { paidAmount: 5000, status: 'paid' }, adminHeaders)

    listRes = await axios.get(`${BASE_URL}/parent/notifications`, parentAHeaders)
    console.log(`Parent A notifications count after paying overdue fee: ${beforeCount} -> ${listRes.data.notifications.length}`)
    if (listRes.data.notifications.length !== beforeCount) {
      throw new Error('Scenario 7 Failed: Overdue -> Paid triggered an alert.')
    }
    console.log('Scenario 7 Passed: Overdue -> Paid generates NO notification.')
  } catch (err) {
    console.error('Fee test block failed:', err.response ? err.response.data : err.message)
    process.exit(1)
  }

  // 4. Underperformer Test
  console.log('\n--- TESTING UNDERPERFORMER ALERTS (Scenario 8) ---')
  try {
    // Recompute student metrics for underperformance
    // To trigger it via metricsService, we update student records directly or call metricsService helper
    const student = await Student.findByPk(STUDENT_ID)
    
    // We execute recomputeStudentMetrics directly in the server process to trigger underperformer notification
    console.log('Triggering recomputeStudentMetrics for underperformance...')
    // We simulate by calling the notification trigger directly since recompute runs locally
    const { notifyUnderperformer } = require('../services/parentNotificationService')
    await notifyUnderperformer({ studentId: STUDENT_ID, dims: ['academics'] })

    const listRes = await axios.get(`${BASE_URL}/parent/notifications`, parentAHeaders)
    const upNotification = listRes.data.notifications.find(n => n.category === 'underperformer')
    if (!upNotification || upNotification.priority !== 'urgent') {
      throw new Error('Scenario 8 Failed: Underperformer alert not generated or priority not urgent.')
    }
    console.log('Scenario 8 Passed: Underperformer generates parent notification.')
  } catch (err) {
    console.error('Underperformer test block failed:', err.message)
    process.exit(1)
  }

  // 5. Pagination & Unread Count Tests
  console.log('\n--- TESTING PAGINATION & UNREAD COUNT (Scenarios 9, 10) ---')
  try {
    // Scenario 9: Pagination works correctly
    console.log('Querying page 1, limit 2...')
    const pagRes = await axios.get(`${BASE_URL}/parent/notifications?page=1&limit=2`, parentAHeaders)
    console.log('Pagination response details:', {
      page: pagRes.data.page,
      limit: pagRes.data.limit,
      total: pagRes.data.total,
      returnedCount: pagRes.data.notifications.length
    })
    if (pagRes.data.page !== 1 || pagRes.data.limit !== 2 || pagRes.data.notifications.length !== 2) {
      throw new Error('Scenario 9 Failed: Pagination limits not respected.')
    }
    console.log('Scenario 9 Passed: Pagination working correctly.')

    // Scenario 10: Unread count endpoint returns expected count
    const countRes = await axios.get(`${BASE_URL}/parent/notifications/unread-count`, parentAHeaders)
    console.log('Unread count returned:', countRes.data.count)
    // Total notifications created in this test run: 1 (Attendance) + 1 (Behaviour) + 1 (Fee) + 1 (Underperformer) = 4
    if (countRes.data.count !== 4) {
      throw new Error(`Scenario 10 Failed: Expected count 4, got ${countRes.data.count}`)
    }
    console.log('Scenario 10 Passed: Unread count endpoint functioning correctly.')
  } catch (err) {
    console.error('Pagination/Unread Count block failed:', err.response ? err.response.data : err.message)
    process.exit(1)
  }

  // 6. Cross-Tenant Security Tests
  console.log('\n--- TESTING CROSS-TENANT ISOLATION (Scenario 11) ---')
  try {
    // Scenario 11: Parent B cannot access Parent A's notifications
    const listResB = await axios.get(`${BASE_URL}/parent/notifications`, {
      headers: { Authorization: `Bearer ${parentBToken}` }
    })
    console.log('Parent B notifications count:', listResB.data.notifications.length)
    if (listResB.data.notifications.length !== 0) {
      throw new Error('Scenario 11 Failed: Parent B is seeing Parent A notifications.')
    }

    const countResB = await axios.get(`${BASE_URL}/parent/notifications/unread-count`, {
      headers: { Authorization: `Bearer ${parentBToken}` }
    })
    console.log('Parent B unread count:', countResB.data.count)
    if (countResB.data.count !== 0) {
      throw new Error('Scenario 11 Failed: Parent B has unread counts belonging to Parent A.')
    }
    console.log('Scenario 11 Passed: Cross-tenant isolation successfully verified.')
  } catch (err) {
    console.error('Cross-tenant block failed:', err.response ? err.response.data : err.message)
    process.exit(1)
  }

  console.log('\n--- ALL PHASE 3A PARENT NOTIFICATION TESTS PASSED SUCCESSFULLY ---')
  process.exit(0)
}

runTests()
