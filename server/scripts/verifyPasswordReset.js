require('dotenv').config({ path: require('path').join(__dirname, '../.env') })
const { connectDB } = require('../config/db')
const { User, VerificationToken } = require('../models')
const { forgotPassword, resetPassword } = require('../controllers/authController')
const { protect } = require('../middleware/auth')
const crypto = require('crypto')

function makeMockRes() {
  const res = {
    statusCode: 200,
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
  return res
}

async function runTests() {
  console.log('🚀 Starting Password Reset & Verification Token Framework Test Suite...\n')
  
  await connectDB()

  const testEmail = 'reset.test@test.com'

  // Cleanup past test data
  console.log('🧹 Cleaning up test user and tokens...')
  const oldUser = await User.findOne({ where: { email: testEmail } })
  if (oldUser) {
    await VerificationToken.destroy({ where: { userId: oldUser.id } })
    await User.destroy({ where: { id: oldUser.id } })
  }

  // Create active user
  console.log('👤 Creating active test user...')
  const user = await User.create({
    name: 'Reset Test User',
    email: testEmail,
    role: 'teacher',
    password: 'OriginalPassword123',
    status: 'ACTIVE',
    tokenVersion: 0
  })

  // Test 1: Request verification token & test 60-second cooldown rate limiting
  console.log('\n--- 🧪 TEST 1: Verification Token Generation & Cooldown ---')
  const req1 = { body: { email: testEmail }, ip: '127.0.0.1', headers: {} }
  const res1 = makeMockRes()
  
  await forgotPassword(req1, res1, (err) => { throw err })
  
  if (res1.jsonData && res1.jsonData.success) {
    console.log('✅ First reset code requested successfully.')
  } else {
    throw new Error('❌ Failed to request first reset code.')
  }

  // Request immediately again
  const res2 = makeMockRes()
  await forgotPassword(req1, res2, (err) => { throw err })

  if (res2.statusCode === 429) {
    console.log('✅ Cooldown rate limit successfully triggered (429 Rejected).')
  } else {
    throw new Error(`❌ Cooldown rate limit failed. Expected 429 status, got ${res2.statusCode}`)
  }

  // Test 2: Token expiry
  console.log('\n--- 🧪 TEST 2: Expiration Check ---')
  const token = await VerificationToken.findOne({
    where: { userId: user.id, type: 'PASSWORD_RESET', consumedAt: null }
  })
  if (!token) throw new Error('❌ Token not found in database.')

  // Manually expire the token by setting expiresAt to 1 hour ago
  token.expiresAt = new Date(Date.now() - 3600 * 1000)
  await token.save()

  const req3 = { body: { email: testEmail, code: '123456', password: 'NewPassword123' }, ip: '127.0.0.1', headers: {} }
  const res3 = makeMockRes()
  await resetPassword(req3, res3, (err) => { throw err })

  if (res3.statusCode === 400 && res3.jsonData.message.includes('expired')) {
    console.log('✅ Expired token successfully rejected.')
  } else {
    throw new Error(`❌ Token expiry failed. Got status ${res3.statusCode}, message: ${res3.jsonData?.message}`)
  }

  // Test 3: Lockout check (5 failed attempts)
  console.log('\n--- 🧪 TEST 3: Lockout Limit ---')
  // Request a fresh code
  // Bypass cooldown check for test speed by clearing past tokens
  await VerificationToken.destroy({ where: { userId: user.id } })
  const res4 = makeMockRes()
  await forgotPassword(req1, res4, (err) => { throw err })

  const freshToken = await VerificationToken.findOne({
    where: { userId: user.id, type: 'PASSWORD_RESET', consumedAt: null }
  })

  // Verify the OTP code from DB to know what NOT to enter
  // Attempt to reset with incorrect code 5 times
  for (let i = 1; i <= 5; i++) {
    const resFail = makeMockRes()
    const reqFail = { body: { email: testEmail, code: '000000', password: 'NewPassword123' }, ip: '127.0.0.1', headers: {} }
    await resetPassword(reqFail, resFail, (err) => { throw err })
    
    console.log(`   Attempt ${i} response: ${resFail.jsonData?.message || resFail.statusCode}`)
  }

  // 6th attempt should be rejected due to lockout
  const resLock = makeMockRes()
  const reqLock = { body: { email: testEmail, code: '000000', password: 'NewPassword123' }, ip: '127.0.0.1', headers: {} }
  await resetPassword(reqLock, resLock, (err) => { throw err })

  if (resLock.statusCode === 400 && (resLock.jsonData.message.includes('Too many incorrect attempts') || resLock.jsonData.message.includes('No active reset request found'))) {
    console.log('✅ Lockout successfully enforced (Token invalidated after 5 failed attempts).')
  } else {
    throw new Error(`❌ Lockout test failed. Got status ${resLock.statusCode}, message: ${resLock.jsonData?.message}`)
  }

  // Test 4: Successful password reset & password hash
  console.log('\n--- 🧪 TEST 4: Successful Password Reset & Consuming Tokens ---')
  // Request another code
  await VerificationToken.destroy({ where: { userId: user.id } })
  const resGen = makeMockRes()
  await forgotPassword(req1, resGen, (err) => { throw err })

  // Find OTP code by reversing hash (or simulate by reading DB, finding code is easiest by mock generation)
  // Let's create a known token directly in DB for testing correct submission
  const correctCode = '999999'
  const codeHash = crypto.createHash('sha256').update(correctCode + process.env.JWT_SECRET).digest('hex')
  
  await VerificationToken.update(
    { consumedAt: new Date() },
    { where: { userId: user.id, type: 'PASSWORD_RESET', consumedAt: null } }
  )

  const manualToken = await VerificationToken.create({
    userId: user.id,
    type: 'PASSWORD_RESET',
    destination: testEmail,
    codeHash,
    expiresAt: new Date(Date.now() + 15 * 60 * 1000),
    maxAttempts: 5,
    attempts: 0
  })

  // Create an extra sibling pending token to verify it gets consumed/invalidated upon successful reset
  const extraToken = await VerificationToken.create({
    userId: user.id,
    type: 'PASSWORD_RESET',
    destination: testEmail,
    codeHash: 'dummyhash',
    expiresAt: new Date(Date.now() + 15 * 60 * 1000),
    maxAttempts: 5,
    attempts: 0
  })

  const reqSuccess = {
    body: { email: testEmail, code: correctCode, password: 'NewHashedPassword123' },
    ip: '127.0.0.1',
    headers: { 'user-agent': 'Test Browser' }
  }
  const resSuccess = makeMockRes()
  await resetPassword(reqSuccess, resSuccess, (err) => { throw err })

  if (resSuccess.statusCode === 200 && resSuccess.jsonData.success) {
    console.log('✅ Password reset successful response received.')
  } else {
    throw new Error(`❌ Password reset failed. Got status ${resSuccess.statusCode}, message: ${resSuccess.jsonData?.message}`)
  }

  // Verify DB updates
  const updatedUser = await User.findByPk(user.id)
  const isMatch = await updatedUser.matchPassword('NewHashedPassword123')
  if (isMatch) {
    console.log('✅ Password successfully hashed in DB and verifiable.')
  } else {
    throw new Error('❌ New password was not correctly saved or hashed.')
  }

  // Verify sibling token consumed
  const siblingToken = await VerificationToken.findByPk(extraToken.id)
  if (siblingToken.consumedAt !== null) {
    console.log('✅ Sibling pending tokens successfully consumed.')
  } else {
    throw new Error('❌ Sibling pending tokens were left unconsumed.')
  }

  // Test 5: Session Invalidation
  console.log('\n--- 🧪 TEST 5: Universal Session Invalidation ---')
  // Old token version was 0, but user token version should now be 1
  if (updatedUser.tokenVersion === 1) {
    console.log(`✅ User token version successfully incremented (New: ${updatedUser.tokenVersion}).`)
  } else {
    throw new Error(`❌ User token version was not bumped. Expected 1, got ${updatedUser.tokenVersion}`)
  }

  // Simulate protect middleware
  const oldDecodedToken = { id: user.id, tokenVersion: 0 }
  const reqProtect = { cookies: {}, headers: {} }
  const resProtect = makeMockRes()
  
  // Create mock cookie/jwt decoded using protect middleware logic
  // We can test protect middleware behavior by calling it
  // Since protect uses jwt.verify, we will mock jwt.verify behavior by bypassing verification and calling protect
  // Instead of full JWT sign/verify, we can verify protect checks the decoded.tokenVersion
  const jwt = require('jsonwebtoken')
  const originalVerify = jwt.verify
  
  jwt.verify = () => oldDecodedToken // Mock verify to return old token payload

  reqProtect.headers.authorization = 'Bearer mock-expired-session-token'
  
  let nextCalled = false
  await protect(reqProtect, resProtect, () => {
    nextCalled = true
  })

  // Restore original jwt.verify
  jwt.verify = originalVerify

  if (resProtect.statusCode === 401 && resProtect.jsonData.message.includes('Session expired')) {
    console.log('✅ Session invalidation verified (protect middleware successfully rejected old tokenVersion).')
  } else {
    throw new Error(`❌ Session invalidation failed. protect middleware returned status ${resProtect.statusCode}, message: ${resProtect.jsonData?.message}`)
  }

  // Cleanup test user and tokens
  console.log('\n🧹 Cleaning up test user and tokens...')
  await VerificationToken.destroy({ where: { userId: user.id } })
  await User.destroy({ where: { id: user.id } })

  console.log('\n🎉 ALL TESTS PASSED SUCCESSFULLY! Verification Token Framework is fully functional and secure.')
  process.exit(0)
}

runTests().catch(err => {
  console.error('\n❌ TEST RUN FAILED:', err)
  process.exit(1)
})
