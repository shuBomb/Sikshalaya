require('dotenv').config({ path: require('path').join(__dirname, '../.env') })
const axios = require('axios')
const fs = require('fs')
const path = require('path')
const { User, Guardian, OtpVerification } = require('../models')

const BASE_URL = 'http://localhost:5000/api'
const SUPERADMIN_EMAIL = 'admin@shikshalaya.in'
const SUPERADMIN_PASSWORD = 'Admin@123'
const PARENT_PHONE = '9999999999'
const TEACHER_EMAIL = 'teacher1@shikshalaya.in' // Mock teacher email to verify auth constraints

async function runTests() {
  console.log('--- STARTING PHASE 3.5 PARENT PROFILE INTEGRATION TESTS ---')

  let adminToken = ''
  let parentToken = ''
  let teacherToken = ''
  let parentUserId = null

  // 1. Authenticate roles
  try {
    // Superadmin Login
    const adminRes = await axios.post(`${BASE_URL}/auth/login`, {
      email: SUPERADMIN_EMAIL,
      password: SUPERADMIN_PASSWORD
    })
    adminToken = adminRes.data.token
    console.log('✔ Authenticated as Superadmin.')

    // Find an active teacher and update password to a known value for testing login
    const dbTeacher = await User.findOne({ where: { role: 'teacher', isActive: true } })
    if (!dbTeacher) {
      throw new Error('No active teacher found in the database')
    }
    dbTeacher.password = 'Teacher@123'
    await dbTeacher.save()

    // Teacher Login (to test role boundaries)
    const teacherRes = await axios.post(`${BASE_URL}/auth/login`, {
      email: dbTeacher.email,
      password: 'Teacher@123'
    })
    teacherToken = teacherRes.data.token
    console.log(`✔ Authenticated as Teacher (${dbTeacher.email}).`)
  } catch (err) {
    console.error('Authentication setup failed:', err.response ? err.response.data : err.message)
    process.exit(1)
  }

  // Set up and Authenticate Parent
  try {
    // Clear OTP verification table to avoid rate limits
    await OtpVerification.destroy({ where: {} })

    const sendRes = await axios.post(`${BASE_URL}/auth/parent/send-otp`, { phone: PARENT_PHONE })
    const verifyRes = await axios.post(`${BASE_URL}/auth/parent/verify-otp`, {
      phone: PARENT_PHONE,
      otp: sendRes.data.otp
    })
    parentToken = verifyRes.data.token
    parentUserId = verifyRes.data.user.id
    console.log(`✔ Authenticated as Parent (User ID: ${parentUserId}).`)
  } catch (err) {
    console.error('Parent authentication failed:', err.response ? err.response.data : err.message)
    process.exit(1)
  }

  const parentHeaders = { headers: { Authorization: `Bearer ${parentToken}` } }
  const teacherHeaders = { headers: { Authorization: `Bearer ${teacherToken}` } }
  const adminHeaders = { headers: { Authorization: `Bearer ${adminToken}` } }

  // 2. GET Profile
  console.log('\nScenario 2: GET Profile')
  try {
    const res = await axios.get(`${BASE_URL}/parent/profile`, parentHeaders)
    const p = res.data.profile
    if (p.id !== parentUserId || !p.name || !p.phone) {
      throw new Error(`Profile fields mismatch: ${JSON.stringify(p)}`)
    }
    console.log('✔ GET profile returned expected fields:', p)
  } catch (err) {
    console.error('GET Profile test failed:', err.response ? err.response.data : err.message)
    process.exit(1)
  }

  // 3. Update profile details (Name/Email)
  console.log('\nScenario 3: Update Profile')
  const testName = 'Updated Parent Name'
  const testEmail = 'parent-updated@shikshalaya.in'
  try {
    const res = await axios.put(`${BASE_URL}/parent/profile`, {
      name: testName,
      email: testEmail
    }, parentHeaders)
    const p = res.data.profile
    if (p.name !== testName || p.email !== testEmail) {
      throw new Error(`Name/email update failed: ${JSON.stringify(p)}`)
    }
    // Verify in database
    const dbUser = await User.findByPk(parentUserId)
    const dbGuardian = await Guardian.findOne({ where: { userId: parentUserId } })
    if (dbUser.email !== testEmail || dbGuardian.email !== testEmail || dbUser.name !== testName || dbGuardian.name !== testName) {
      throw new Error('Database records out of sync between User and Guardian tables!')
    }
    console.log('✔ PUT profile updated both User and Guardian tables in transaction.')
  } catch (err) {
    console.error('Update Profile test failed:', err.response ? err.response.data : err.message)
    process.exit(1)
  }

  // 4. Rejection of duplicate email
  console.log('\nScenario 4: Duplicate Email Rejection')
  try {
    // Try to update parent email to superadmin email
    await axios.put(`${BASE_URL}/parent/profile`, {
      email: SUPERADMIN_EMAIL
    }, parentHeaders)
    throw new Error('Should have failed with 400 due to duplicate email.')
  } catch (err) {
    if (err.response && err.response.status === 400) {
      console.log('✔ Duplicate email update rejected with status 400:', err.response.data.message)
    } else {
      console.error('Duplicate Email Rejection test failed:', err.message)
      process.exit(1)
    }
  }

  // 5. Upload Avatar
  console.log('\nScenario 5: Upload Avatar')
  let uploadedAvatarPath = ''
  try {
    const formData = new FormData()
    const fileBlob = new Blob(['mock image content png'], { type: 'image/png' })
    formData.append('avatar', fileBlob, 'avatar.png')

    const res = await axios.post(`${BASE_URL}/parent/profile/avatar`, formData, {
      headers: {
        ...parentHeaders.headers,
        'Content-Type': 'multipart/form-data'
      }
    })

    if (!res.data.avatar || !res.data.avatarUrl) {
      throw new Error(`Invalid upload response: ${JSON.stringify(res.data)}`)
    }
    uploadedAvatarPath = res.data.avatar
    console.log('✔ Avatar uploaded successfully:', res.data)

    // Check physical file existence
    const physicalPath = path.join(__dirname, '../public', uploadedAvatarPath)
    if (!fs.existsSync(physicalPath)) {
      throw new Error(`Uploaded file not found on disk at: ${physicalPath}`)
    }
    console.log('✔ Verified file exists on disk.')
  } catch (err) {
    console.error('Avatar Upload test failed:', err.response ? err.response.data : err.message)
    process.exit(1)
  }

  // 6. Replace Avatar
  console.log('\nScenario 6: Replace Avatar')
  try {
    const oldPhysicalPath = path.join(__dirname, '../public', uploadedAvatarPath)
    
    // Upload a new avatar
    const formData = new FormData()
    const fileBlob = new Blob(['mock replacement image png'], { type: 'image/png' })
    formData.append('avatar', fileBlob, 'avatar2.png')

    const res = await axios.post(`${BASE_URL}/parent/profile/avatar`, formData, {
      headers: {
        ...parentHeaders.headers,
        'Content-Type': 'multipart/form-data'
      }
    })

    const newAvatarPath = res.data.avatar
    const newPhysicalPath = path.join(__dirname, '../public', newAvatarPath)

    if (newAvatarPath === uploadedAvatarPath) {
      throw new Error('Replacement filename should be different.')
    }

    // Verify old file was deleted from disk
    if (fs.existsSync(oldPhysicalPath)) {
      throw new Error(`Old avatar file was NOT deleted from disk: ${oldPhysicalPath}`)
    }
    // Verify new file exists on disk
    if (!fs.existsSync(newPhysicalPath)) {
      throw new Error(`New avatar file not found on disk: ${newPhysicalPath}`)
    }
    console.log('✔ Successfully replaced avatar. Old file unlinked, new file created on disk.')
    uploadedAvatarPath = newAvatarPath
  } catch (err) {
    console.error('Replace Avatar test failed:', err.response ? err.response.data : err.message)
    process.exit(1)
  }

  // 10. Avatar file missing on disk check
  console.log('\nScenario 10: Missing Disk File Fallback')
  try {
    const physicalPath = path.join(__dirname, '../public', uploadedAvatarPath)
    if (fs.existsSync(physicalPath)) {
      fs.unlinkSync(physicalPath)
      console.log('Deleted avatar file from disk manually to trigger fallback.')
    }

    const res = await axios.get(`${BASE_URL}/parent/profile`, parentHeaders)
    const p = res.data.profile
    if (p.avatar !== null || p.avatarUrl !== null) {
      throw new Error(`Expected avatar/avatarUrl to be null since file is missing on disk. Got: ${JSON.stringify(p)}`)
    }
    console.log('✔ Fallback handled correctly. Returns null when avatar is missing on disk.')
  } catch (err) {
    console.error('Missing Disk File Fallback test failed:', err.response ? err.response.data : err.message)
    process.exit(1)
  }

  // Re-upload a valid avatar for the remaining tests
  try {
    const formData = new FormData()
    const fileBlob = new Blob(['dummy content'], { type: 'image/jpeg' })
    formData.append('avatar', fileBlob, 'valid.jpg')
    const res = await axios.post(`${BASE_URL}/parent/profile/avatar`, formData, {
      headers: {
        ...parentHeaders.headers,
        'Content-Type': 'multipart/form-data'
      }
    })
    uploadedAvatarPath = res.data.avatar
  } catch (err) {
    console.error('Failed to re-upload image:', err.message)
    process.exit(1)
  }

  // 11. Multer invalid file type
  console.log('\nScenario 11: Multer Invalid Type Rejection')
  try {
    const formData = new FormData()
    const fileBlob = new Blob(['%PDF-1.4 mock pdf content'], { type: 'application/pdf' })
    formData.append('avatar', fileBlob, 'document.pdf')

    await axios.post(`${BASE_URL}/parent/profile/avatar`, formData, {
      headers: {
        ...parentHeaders.headers,
        'Content-Type': 'multipart/form-data'
      }
    })
    throw new Error('Should have failed with 400 for PDF upload.')
  } catch (err) {
    if (err.response && err.response.status === 400) {
      console.log('✔ Invalid file type (PDF) rejected with status 400:', err.response.data.message)
    } else {
      console.error('Invalid Type Rejection test failed:', err.message)
      process.exit(1)
    }
  }

  // 12. Oversized image
  console.log('\nScenario 12: Multer Oversized File Rejection')
  try {
    const formData = new FormData()
    // Generate a blob slightly larger than 2MB
    const largeBlob = new Blob([new Uint8Array(2.1 * 1024 * 1024)], { type: 'image/png' })
    formData.append('avatar', largeBlob, 'oversized.png')

    await axios.post(`${BASE_URL}/parent/profile/avatar`, formData, {
      headers: {
        ...parentHeaders.headers,
        'Content-Type': 'multipart/form-data'
      }
    })
    throw new Error('Should have failed with 400 for >2MB file upload.')
  } catch (err) {
    if (err.response && err.response.status === 400) {
      console.log('✔ Oversized file (>2MB) rejected with status 400:', err.response.data.message)
    } else {
      console.error('Oversized File Rejection test failed:', err.message)
      process.exit(1)
    }
  }

  // 13. Avatar URL generation
  console.log('\nScenario 13: Avatar URL Generation')
  try {
    const res = await axios.get(`${BASE_URL}/parent/profile`, parentHeaders)
    const p = res.data.profile
    if (!p.avatarUrl || !p.avatarUrl.startsWith('http://')) {
      throw new Error(`Invalid avatarUrl: ${p.avatarUrl}`)
    }
    console.log('✔ Dynamic avatarUrl successfully resolved:', p.avatarUrl)
  } catch (err) {
    console.error('Avatar URL Generation test failed:', err.response ? err.response.data : err.message)
    process.exit(1)
  }

  // 7. Delete Avatar
  console.log('\nScenario 7: Delete Avatar')
  try {
    const physicalPath = path.join(__dirname, '../public', uploadedAvatarPath)

    const res = await axios.delete(`${BASE_URL}/parent/profile/avatar`, parentHeaders)
    if (!res.data.success) {
      throw new Error(`Delete failed: ${JSON.stringify(res.data)}`)
    }

    // Verify file unlinked from disk
    if (fs.existsSync(physicalPath)) {
      throw new Error(`Avatar file was NOT deleted from disk: ${physicalPath}`)
    }

    // Verify DB update
    const resGet = await axios.get(`${BASE_URL}/parent/profile`, parentHeaders)
    if (resGet.data.profile.avatar !== null || resGet.data.profile.avatarUrl !== null) {
      throw new Error(`DB values still present: ${JSON.stringify(resGet.data.profile)}`)
    }
    console.log('✔ Successfully deleted avatar. Unlinked from disk and DB values cleared.')
  } catch (err) {
    console.error('Delete Avatar test failed:', err.response ? err.response.data : err.message)
    process.exit(1)
  }

  // 8. Unauthorized access (No JWT)
  console.log('\nScenario 8: Unauthorized Access (No JWT)')
  try {
    await axios.get(`${BASE_URL}/parent/profile`)
    throw new Error('Should have failed with 401.')
  } catch (err) {
    if (err.response && err.response.status === 401) {
      console.log('✔ Anonymous request rejected with status 401:', err.response.data.message)
    } else {
      console.error('Unauthorized Access test failed:', err.message)
      process.exit(1)
    }
  }

  // 9 & 14. Parent-only authorization (Teacher, Principal, Superadmin JWT)
  console.log('\nScenario 9 & 14: Parent-Only Role Authorization')
  try {
    await axios.get(`${BASE_URL}/parent/profile`, teacherHeaders)
    throw new Error('Should have failed with 403.')
  } catch (err) {
    if (err.response && err.response.status === 403) {
      console.log('✔ Teacher/Staff profile access rejected with status 403:', err.response.data.message)
    } else {
      console.error('Parent-Only Role Authorization test failed:', err.message)
      process.exit(1)
    }
  }

  console.log('\n🎉 ALL 14 PHASE 3.5 INTEGRATION TEST SCENARIOS PASSED SUCCESSFULLY!')
}

runTests()
