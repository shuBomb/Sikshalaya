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
  console.log('\n--- TESTING ATTENDANCE ALERTS ---')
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

    // Scenario 2: Late generates notification
    console.log('Marking Student 4 late on 2026-06-13...')
    await axios.post(`${BASE_URL}/attendance`, {
      classId: 1,
      date: '2026-06-13',
      records: [{ studentId: STUDENT_ID, status: 'late' }]
    }, adminHeaders)

    listRes = await axios.get(`${BASE_URL}/parent/notifications`, parentAHeaders)
    console.log('Parent A notifications length after LATE (Expected 2):', listRes.data.notifications.length)
    if (listRes.data.notifications.length !== 2) {
      throw new Error('Scenario 2 Failed: LATE did not generate an alert.')
    }
    const lateNotification = listRes.data.notifications.find(n => n.body.includes('late'))
    if (!lateNotification || lateNotification.priority !== 'reminder') {
      throw new Error('Scenario 2 Failed: Late notification details/priority mismatch.')
    }
    console.log('Scenario 2 Passed: LATE generates reminder notification.')

    // Scenario 3: Present generates NO notification
    console.log('Marking Student 4 present on 2026-06-14...')
    await axios.post(`${BASE_URL}/attendance`, {
      classId: 1,
      date: '2026-06-14',
      records: [{ studentId: STUDENT_ID, status: 'present' }]
    }, adminHeaders)

    listRes = await axios.get(`${BASE_URL}/parent/notifications`, parentAHeaders)
    console.log('Parent A notifications length after PRESENT (Expected 2):', listRes.data.notifications.length)
    if (listRes.data.notifications.length !== 2) {
      throw new Error('Scenario 3 Failed: PRESENT generated an alert.')
    }
    console.log('Scenario 3 Passed: PRESENT generates NO notification.')
  } catch (err) {
    console.error('Attendance test block failed:', err.response ? err.response.data : err.message)
    process.exit(1)
  }

  // 2. Behaviour Tests
  console.log('\n--- TESTING BEHAVIOUR ALERTS ---')
  try {
    const presetRes = await axios.get(`${BASE_URL}/behaviour/presets`, adminHeaders)
    const negativeMetric = presetRes.data.data.find(m => m.kind === 'negative' && m.weight <= -5)
    const minorMetric = presetRes.data.data.find(m => m.kind === 'negative' && m.weight > -5)
    const positiveMetric = presetRes.data.data.find(m => m.kind === 'positive')

    if (!negativeMetric || !minorMetric || !positiveMetric) {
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
    const behNotification = listRes.data.notifications.find(n => n.category === 'behaviour' && n.priority === 'parent')
    if (!behNotification) {
      throw new Error('Scenario 4 Failed: No major behaviour notification generated.')
    }
    console.log('Scenario 4 Passed: Major negative behaviour generates notification.')

    // Scenario 5: Minor behaviour (weight > -5) generates NO notification
    const currentBehCount = listRes.data.notifications.filter(n => n.category === 'behaviour').length
    console.log(`Logging minor negative behaviour: ${minorMetric.name} (weight: ${minorMetric.weight})`)
    await axios.post(`${BASE_URL}/behaviour/logs`, {
      studentIds: [STUDENT_ID],
      metricId: minorMetric.id,
      note: 'Minor talkative behavior'
    }, adminHeaders)

    listRes = await axios.get(`${BASE_URL}/parent/notifications`, parentAHeaders)
    const newBehCount = listRes.data.notifications.filter(n => n.category === 'behaviour').length
    if (newBehCount !== currentBehCount) {
      throw new Error('Scenario 5 Failed: Minor behaviour triggered a notification.')
    }
    console.log('Scenario 5 Passed: Minor behaviour generates NO notification.')

    // Scenario 5B: Positive behaviour generates a low priority reward notification
    console.log(`Logging positive behaviour reward: ${positiveMetric.name}`)
    await axios.post(`${BASE_URL}/behaviour/logs`, {
      studentIds: [STUDENT_ID],
      metricId: positiveMetric.id,
      note: 'Excellent teamwork'
    }, adminHeaders)

    listRes = await axios.get(`${BASE_URL}/parent/notifications`, parentAHeaders)
    const positiveBehNotification = listRes.data.notifications.find(n => n.category === 'behaviour' && n.priority === 'info')
    if (!positiveBehNotification) {
      throw new Error('Scenario 5B Failed: Positive behaviour reward did not trigger low priority notification.')
    }
    console.log('Scenario 5B Passed: Positive behaviour generates reward notification.')
  } catch (err) {
    console.error('Behaviour test block failed:', err.response ? err.response.data : err.message)
    process.exit(1)
  }

  // 3. Fee Alerts
  console.log('\n--- TESTING FEE ALERTS ---')
  try {
    // Create new Fee -> triggers Fee Reminder
    console.log('Creating a new fee for Student 4...')
    const beforeCount = (await axios.get(`${BASE_URL}/parent/notifications`, parentAHeaders)).data.notifications.length
    
    const feeRes = await axios.post(`${BASE_URL}/fees`, {
      schoolId: 1,
      studentId: STUDENT_ID,
      term: 'Term 2 Fee',
      totalAmount: 6000,
      paidAmount: 0,
      status: 'pending',
      dueDate: '2026-09-30'
    }, adminHeaders)
    const fee = feeRes.data.data

    let listRes = await axios.get(`${BASE_URL}/parent/notifications`, parentAHeaders)
    console.log('Parent A notifications length after creating fee:', listRes.data.notifications.length)
    if (listRes.data.notifications.length !== beforeCount + 1) {
      throw new Error('Fee Reminder Failed: Creating a new fee did not issue reminder.')
    }
    const reminder = listRes.data.notifications.find(n => n.category === 'fees' && n.priority === 'reminder')
    if (!reminder) {
      throw new Error('Fee Reminder Failed: Expected fee reminder notification of reminder priority.')
    }
    console.log('Fee Reminder Passed: Creating new fee issues reminder notification.')

    // Scenario 6: Fee pending -> overdue generates notification
    console.log(`Updating fee ID ${fee.id} status to overdue...`)
    await axios.put(`${BASE_URL}/fees/${fee.id}`, { status: 'overdue' }, adminHeaders)

    listRes = await axios.get(`${BASE_URL}/parent/notifications`, parentAHeaders)
    const feeNotification = listRes.data.notifications.find(n => n.category === 'fees' && n.priority === 'parent')
    if (!feeNotification) {
      throw new Error('Scenario 6 Failed: Fee overdue notification not generated.')
    }
    console.log('Scenario 6 Passed: Pending -> Overdue generates notification.')
  } catch (err) {
    console.error('Fee test block failed:', err.response ? err.response.data : err.message)
    process.exit(1)
  }

  // 4. Underperformer Test
  console.log('\n--- TESTING UNDERPERFORMER ALERTS ---')
  try {
    console.log('Triggering recomputeStudentMetrics for underperformance...')
    const { notifyUnderperformer } = require('../services/parentNotificationService')
    await notifyUnderperformer({ studentId: STUDENT_ID, dims: ['academics'] })

    const listRes = await axios.get(`${BASE_URL}/parent/notifications`, parentAHeaders)
    const upNotification = listRes.data.notifications.find(n => n.category === 'underperformance')
    if (!upNotification || upNotification.priority !== 'urgent') {
      throw new Error('Scenario 8 Failed: Underperformer alert not generated or priority not urgent.')
    }
    console.log('Scenario 8 Passed: Underperformer generates parent notification.')
  } catch (err) {
    console.error('Underperformer test block failed:', err.message)
    process.exit(1)
  }

  // 5. Assessment Scheduling & Results Publishing
  console.log('\n--- TESTING ASSESSMENT & RESULT ALERTS ---')
  try {
    // 5A. Assessment Scheduled
    console.log('Creating (scheduling) a new Class Test assessment...')
    const assRes = await axios.post(`${BASE_URL}/assessments`, {
      schoolId: 1,
      classNum: 1, // Resolves to classId 1 in Sikshalaya
      type: 'class_test',
      subjectId: 'Mathematics',
      maxMarks: 50,
      title: 'Mathematics Test 1'
    }, adminHeaders)
    const assessment = assRes.data.data

    let listRes = await axios.get(`${BASE_URL}/parent/notifications`, parentAHeaders)
    const scheduledNotification = listRes.data.notifications.find(n => n.category === 'assessment')
    if (!scheduledNotification) {
      throw new Error('Assessment Scheduled Failed: No notification generated.')
    }
    console.log('Assessment Scheduled Passed: New assessment triggers notification.')

    // 5B. Result Published (Submit test marks)
    console.log('Entering marks for Student 4...')
    await axios.patch(`${BASE_URL}/assessments/${assessment.id}/marks/${STUDENT_ID}`, {
      marksObtained: 45,
      isAbsent: false
    }, adminHeaders)

    console.log('Submitting assessment (publishing results)...')
    await axios.post(`${BASE_URL}/assessments/${assessment.id}/submit`, {}, adminHeaders)

    listRes = await axios.get(`${BASE_URL}/parent/notifications`, parentAHeaders)
    const resultNotification = listRes.data.notifications.find(n => n.category === 'result')
    if (!resultNotification) {
      throw new Error('Result Published Failed: No result notification generated.')
    }
    console.log('Result Published Passed: Submitting assessment marks triggers result notification.')
  } catch (err) {
    console.error('Assessment/Result test block failed:', err.response ? err.response.data : err.message)
    process.exit(1)
  }

  // 6. Notices Tests
  console.log('\n--- TESTING NOTICES ALERTS ---')
  try {
    console.log('Posting a new school-wide notice...')
    await axios.post(`${BASE_URL}/notices`, {
      schoolId: 1,
      title: 'Annual Day Celebrations',
      body: 'Annual Day is scheduled on 2026-07-05.',
      priority: 'info',
      audience: 'ALL'
    }, adminHeaders)

    let listRes = await axios.get(`${BASE_URL}/parent/notifications`, parentAHeaders)
    const noticeNotification = listRes.data.notifications.find(n => n.category === 'notice')
    if (!noticeNotification) {
      throw new Error('Notice Created Failed: Parent did not receive notice notification.')
    }
    console.log('Notice Created Passed: Notice generates push alert to parent.')
  } catch (err) {
    console.error('Notices test block failed:', err.response ? err.response.data : err.message)
    process.exit(1)
  }

  // 7. Pagination & Unread Count Tests
  console.log('\n--- TESTING PAGINATION & UNREAD COUNT ---')
  try {
    console.log('Querying page 1, limit 2...')
    const pagRes = await axios.get(`${BASE_URL}/parent/notifications?page=1&limit=2`, parentAHeaders)
    console.log('Pagination details:', {
      page: pagRes.data.page,
      limit: pagRes.data.limit,
      total: pagRes.data.total,
      returnedCount: pagRes.data.notifications.length
    })
    if (pagRes.data.page !== 1 || pagRes.data.limit !== 2 || pagRes.data.notifications.length !== 2) {
      throw new Error('Pagination Failed: limits or metadata incorrect.')
    }
    console.log('Pagination Passed: Pagination metadata verified.')

    const countRes = await axios.get(`${BASE_URL}/parent/notifications/unread-count`, parentAHeaders)
    console.log('Unread count returned:', countRes.data.count)
    if (countRes.data.count === 0) {
      throw new Error('Unread Count Failed: returned 0 unread.')
    }
    console.log('Unread Count Passed: Unread notifications count validated.')
  } catch (err) {
    console.error('Pagination/Unread Count block failed:', err.response ? err.response.data : err.message)
    process.exit(1)
  }

  // 8. Cross-Tenant Security Tests
  console.log('\n--- TESTING CROSS-TENANT ISOLATION ---')
  try {
    const listResB = await axios.get(`${BASE_URL}/parent/notifications`, {
      headers: { Authorization: `Bearer ${parentBToken}` }
    })
    console.log('Parent B notifications count:', listResB.data.notifications.length)

    // Check that Parent B does NOT see private notifications for Student 4 (Anjali Nair)
    const privateNotifications = listResB.data.notifications.filter(n =>
      n.body.includes('Anjali Nair') || n.body.includes('Term 2 Fee') || n.category === 'underperformance'
    )
    if (privateNotifications.length > 0) {
      console.log('Leaked notifications for Parent B:', JSON.stringify(privateNotifications, null, 2))
      throw new Error('Scenario 11 Failed: Parent B is seeing Parent A/Student 4 private notifications.')
    }

    const countResB = await axios.get(`${BASE_URL}/parent/notifications/unread-count`, {
      headers: { Authorization: `Bearer ${parentBToken}` }
    })
    console.log('Parent B unread count:', countResB.data.count)
    console.log('Scenario 11 Passed: Cross-tenant isolation successfully verified.')
  } catch (err) {
    console.error('Cross-tenant block failed:', err.response ? err.response.data : err.message)
    process.exit(1)
  }

  console.log('\n--- ALL SPRINT 5 NOTIFICATION INTEGRATION TESTS PASSED SUCCESSFULLY ---')
  process.exit(0)
}

runTests()
