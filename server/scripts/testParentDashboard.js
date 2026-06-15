const axios = require('axios')

const BASE_URL = 'http://localhost:5000/api'
const PHONE = '+919999999999'

async function runTests() {
  console.log('--- STARTING PARENT DASHBOARD INTEGRATION TESTS ---')

  let token = ''
  let studentId = 4

  // 1. Send OTP
  try {
    const resSend = await axios.post(`${BASE_URL}/auth/parent/send-otp`, { phone: PHONE })
    console.log('\nStep 1: Send OTP')
    console.log('Status:', resSend.status)
    const otp = resSend.data.otp
    console.log('OTP Received (Dev Mode):', otp)

    // 2. Verify OTP
    const resVerify = await axios.post(`${BASE_URL}/auth/parent/verify-otp`, { phone: PHONE, otp })
    console.log('\nStep 2: Verify OTP')
    console.log('Status:', resVerify.status)
    token = resVerify.data.token
    console.log('JWT Token successfully acquired.')
  } catch (err) {
    console.error('Login flow failed:', err.response ? err.response.data : err.message)
    process.exit(1)
  }

  const authHeader = { headers: { Authorization: `Bearer ${token}` } }

  // 3. Test GET /children
  try {
    const res = await axios.get(`${BASE_URL}/parent/children`, authHeader)
    console.log('\nTest 3: GET /parent/children')
    console.log('Status:', res.status)
    console.log('Response:', JSON.stringify(res.data, null, 2))
  } catch (err) {
    console.error('Test 3 Failed:', err.response ? err.response.data : err.message)
  }

  // 4. Test GET /child/:studentId
  try {
    const res = await axios.get(`${BASE_URL}/parent/child/${studentId}`, authHeader)
    console.log(`\nTest 4: GET /parent/child/${studentId} (Profile)`)
    console.log('Status:', res.status)
    console.log('Response:', JSON.stringify(res.data, null, 2))
  } catch (err) {
    console.error('Test 4 Failed:', err.response ? err.response.data : err.message)
  }

  // 5. Test GET /child/:studentId/dashboard
  try {
    const res = await axios.get(`${BASE_URL}/parent/child/${studentId}/dashboard`, authHeader)
    console.log(`\nTest 5: GET /parent/child/${studentId}/dashboard`)
    console.log('Status:', res.status)
    console.log('Response:', JSON.stringify(res.data, null, 2))
  } catch (err) {
    console.error('Test 5 Failed:', err.response ? err.response.data : err.message)
  }

  // 6. Test GET /child/:studentId/attendance
  try {
    const res = await axios.get(`${BASE_URL}/parent/child/${studentId}/attendance`, authHeader)
    console.log(`\nTest 6: GET /parent/child/${studentId}/attendance`)
    console.log('Status:', res.status)
    console.log('Response:', JSON.stringify(res.data, null, 2))
  } catch (err) {
    console.error('Test 6 Failed:', err.response ? err.response.data : err.message)
  }

  // 7. Test GET /child/:studentId/fees
  try {
    const res = await axios.get(`${BASE_URL}/parent/child/${studentId}/fees`, authHeader)
    console.log(`\nTest 7: GET /parent/child/${studentId}/fees`)
    console.log('Status:', res.status)
    console.log('Response:', JSON.stringify(res.data, null, 2))
  } catch (err) {
    console.error('Test 7 Failed:', err.response ? err.response.data : err.message)
  }

  // 8. Test GET /child/:studentId/assessments
  try {
    const res = await axios.get(`${BASE_URL}/parent/child/${studentId}/assessments`, authHeader)
    console.log(`\nTest 8: GET /parent/child/${studentId}/assessments`)
    console.log('Status:', res.status)
    console.log('Response:', JSON.stringify(res.data, null, 2))
  } catch (err) {
    console.error('Test 8 Failed:', err.response ? err.response.data : err.message)
  }

  // 9. Test GET /child/:studentId/behaviour
  try {
    const res = await axios.get(`${BASE_URL}/parent/child/${studentId}/behaviour`, authHeader)
    console.log(`\nTest 9: GET /parent/child/${studentId}/behaviour`)
    console.log('Status:', res.status)
    console.log('Response:', JSON.stringify(res.data, null, 2))
  } catch (err) {
    console.error('Test 9 Failed:', err.response ? err.response.data : err.message)
  }

  // 10. Test GET /child/999/dashboard (Unauthorized Access Check)
  try {
    console.log('\nTest 10: GET /parent/child/999/dashboard (Unauthorized Access Check)')
    await axios.get(`${BASE_URL}/parent/child/999/dashboard`, authHeader)
    console.error('Test 10 Failed: Access was NOT denied (Expected 403)')
  } catch (err) {
    console.log('Status:', err.response ? err.response.status : err.message)
    console.log('Response (Expected 403):', err.response ? err.response.data : err.message)
  }

  console.log('\n--- DASHBOARD TESTS COMPLETED ---')
}

runTests()
