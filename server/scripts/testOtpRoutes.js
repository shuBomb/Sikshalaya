const http = require('http')

const PORT = process.env.PORT || 5000

function postRequest(path, data, token = null) {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify(data)
    const options = {
      hostname: 'localhost',
      port: PORT,
      path: path,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData),
        ...(token && { 'Authorization': `Bearer ${token}` })
      }
    }

    const req = http.request(options, (res) => {
      let body = ''
      res.on('data', (chunk) => body += chunk)
      res.on('end', () => {
        try {
          resolve({ statusCode: res.statusCode, data: JSON.parse(body) })
        } catch {
          resolve({ statusCode: res.statusCode, raw: body })
        }
      })
    })

    req.on('error', (e) => reject(e))
    req.write(postData)
    req.end()
  })
}

function getRequest(path, token = null) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: PORT,
      path: path,
      method: 'GET',
      headers: {
        ...(token && { 'Authorization': `Bearer ${token}` })
      }
    }

    const req = http.request(options, (res) => {
      let body = ''
      res.on('data', (chunk) => body += chunk)
      res.on('end', () => {
        try {
          resolve({ statusCode: res.statusCode, data: JSON.parse(body) })
        } catch {
          resolve({ statusCode: res.statusCode, raw: body })
        }
      })
    })

    req.on('error', (e) => reject(e))
    req.end()
  })
}

async function runTests() {
  console.log('--- STARTING PARENT OTP API TESTS ---')
  
  // Test 1: Send OTP to invalid phone
  console.log('\nTest 1: Send OTP to invalid phone number')
  const res1 = await postRequest('/api/auth/parent/send-otp', { phone: '+1234567890' })
  console.log('Status:', res1.statusCode)
  console.log('Response:', res1.data)

  // Test 2: Send OTP to valid phone (9999999999)
  console.log('\nTest 2: Send OTP to valid phone (9999999999)')
  const res2 = await postRequest('/api/auth/parent/send-otp', { phone: '9999999999' })
  console.log('Status:', res2.statusCode)
  console.log('Response:', res2.data)
  
  if (!res2.data || !res2.data.success) {
    throw new Error('Send OTP failed')
  }
  
  const otp = res2.data.otp
  console.log(`Received OTP from Dev response: ${otp}`)

  // Test 3: Verify with incorrect OTP
  console.log('\nTest 3: Verify with incorrect OTP')
  const res3 = await postRequest('/api/auth/parent/verify-otp', { phone: '9999999999', otp: '000000' })
  console.log('Status:', res3.statusCode)
  console.log('Response:', res3.data)

  // Test 4: Verify with correct OTP
  console.log('\nTest 4: Verify with correct OTP')
  const res4 = await postRequest('/api/auth/parent/verify-otp', { phone: '9999999999', otp })
  console.log('Status:', res4.statusCode)
  console.log('Response:', JSON.stringify(res4.data, null, 2))

  if (!res4.data || !res4.data.success) {
    throw new Error('Verify OTP failed')
  }

  const token = res4.data.token

  // Test 5: GET /api/auth/parent/me
  console.log('\nTest 5: GET /api/auth/parent/me')
  const res5 = await getRequest('/api/auth/parent/me', token)
  console.log('Status:', res5.statusCode)
  console.log('Response:', JSON.stringify(res5.data, null, 2))

  // Test 6: POST /api/auth/parent/logout
  console.log('\nTest 6: POST /api/auth/parent/logout')
  const res6 = await postRequest('/api/auth/parent/logout', {}, token)
  console.log('Status:', res6.statusCode)
  console.log('Response:', res6.data)
}

runTests().then(() => {
  console.log('\n--- TESTS COMPLETED SUCCESSFULLY ---')
  process.exit(0)
}).catch(err => {
  console.error('\n--- TEST EXECUTION FAILED ---', err)
  process.exit(1)
})
