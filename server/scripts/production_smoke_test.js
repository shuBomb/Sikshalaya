require('dotenv').config({ path: require('path').join(__dirname, '../.env') })
const axios = require('axios')
const { DeviceToken } = require('../models')

const BASE_URL = 'http://localhost:5000/api'

async function runSmokeTest() {
  console.log('--- STARTING PRODUCTION DEPLOYMENT SMOKE TEST ---')
  console.log('NOTE: This test is fully non-destructive and safe for production.\n')
  
  let parentToken = ''
  let testUserId = null
  const dummyToken = 'smoke-test-dummy-fcm-token-' + Date.now()

  try {
    // 1. Authenticate Parent (phone: 9999999999)
    console.log('Step 1: Authenticating test parent phone 9999999999...')
    const otpRes = await axios.post(`${BASE_URL}/auth/parent/send-otp`, { phone: '9999999999' })
    const verifyRes = await axios.post(`${BASE_URL}/auth/parent/verify-otp`, { phone: '9999999999', otp: otpRes.data.otp })
    parentToken = verifyRes.data.token
    testUserId = verifyRes.data.user.id
    console.log(`✅ Authentication successful. Parent User ID: ${testUserId}\n`)
  } catch (err) {
    console.error('❌ Authentication failed:', err.response ? err.response.data : err.message)
    process.exit(1)
  }

  const headers = { headers: { Authorization: `Bearer ${parentToken}` } }

  try {
    // 2. Register a temporary Device Token
    console.log('Step 2: Testing device token registration API...')
    const registerRes = await axios.post(`${BASE_URL}/notifications/register-token`, {
      token: dummyToken,
      deviceType: 'android',
      deviceId: 'smoke-test-device-id'
    }, headers)
    console.log('✅ Token registration API responded successfully:', registerRes.data)

    // Check DB record
    const dbToken = await DeviceToken.findOne({ where: { token: dummyToken } })
    if (!dbToken) {
      throw new Error('Device token record not found in database after registration API call.')
    }
    console.log('✅ Verified device token record created in DB.\n')
  } catch (err) {
    console.error('❌ Token registration verification failed:', err.response ? err.response.data : err.message)
    await cleanUpToken(dummyToken)
    process.exit(1)
  }

  try {
    // 3. Verify Notifications List API
    console.log('Step 3: Querying notifications list API...')
    const listRes = await axios.get(`${BASE_URL}/parent/notifications`, headers)
    console.log(`✅ Notifications API returned 200 OK (Found ${listRes.data.notifications.length} notifications)\n`)
    
    // 4. Verify Unread Count API
    console.log('Step 4: Querying unread notifications count API...')
    const countRes = await axios.get(`${BASE_URL}/parent/notifications/unread-count`, headers)
    console.log(`✅ Unread count API returned 200 OK (Count: ${countRes.data.count})\n`)
  } catch (err) {
    console.error('❌ Notification APIs verification failed:', err.response ? err.response.data : err.message)
    await cleanUpToken(dummyToken)
    process.exit(1)
  }

  // 5. Clean up
  await cleanUpToken(dummyToken)
  console.log('--- ALL NON-DESTRUCTIVE SMOKE TESTS PASSED SUCCESSFULLY ---')
  process.exit(0)
}

async function cleanUpToken(token) {
  try {
    console.log('Step 5: Cleaning up temporary test device token from database...')
    await DeviceToken.destroy({ where: { token } })
    console.log('✅ Cleanup complete.')
  } catch (err) {
    console.error('⚠️ Cleanup failed:', err.message)
  }
}

runSmokeTest()
