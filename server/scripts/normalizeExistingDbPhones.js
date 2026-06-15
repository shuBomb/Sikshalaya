require('dotenv').config()
const { connectDB } = require('../config/db')
const { User, Guardian, Student } = require('../models')
const { normalizePhone } = require('../utils/phone')

async function run() {
  await connectDB()

  console.log('--- STARTING DATABASE PHONE NORMALIZATION ---')

  // Normalize Users
  const users = await User.findAll()
  console.log(`Processing ${users.length} User records...`)
  let usersUpdated = 0
  for (const user of users) {
    if (user.phone) {
      const normalized = normalizePhone(user.phone)
      if (user.phone !== normalized) {
        console.log(`Normalizing User ID ${user.id} phone: ${user.phone} -> ${normalized}`)
        user.phone = normalized
        await user.save({ hooks: false }) // Skip hooks to avoid duplicate re-run
        usersUpdated++
      }
    }
  }

  // Normalize Guardians
  const guardians = await Guardian.findAll()
  console.log(`Processing ${guardians.length} Guardian records...`)
  let guardiansUpdated = 0
  for (const g of guardians) {
    if (g.phone) {
      const normalized = normalizePhone(g.phone)
      if (g.phone !== normalized) {
        console.log(`Normalizing Guardian ID ${g.id} phone: ${g.phone} -> ${normalized}`)
        g.phone = normalized
        await g.save({ hooks: false })
        guardiansUpdated++
      }
    }
  }

  // Normalize Students (guardianPhone)
  const students = await Student.findAll()
  console.log(`Processing ${students.length} Student records...`)
  let studentsUpdated = 0
  for (const s of students) {
    if (s.guardianPhone) {
      const normalized = normalizePhone(s.guardianPhone)
      if (s.guardianPhone !== normalized) {
        console.log(`Normalizing Student ID ${s.id} guardianPhone: ${s.guardianPhone} -> ${normalized}`)
        s.guardianPhone = normalized
        await s.save({ hooks: false })
        studentsUpdated++
      }
    }
  }

  console.log(`\nNormalization completed!`)
  console.log(`Users Updated: ${usersUpdated}`)
  console.log(`Guardians Updated: ${guardiansUpdated}`)
  console.log(`Students Updated: ${studentsUpdated}`)
}

run().then(() => {
  process.exit(0)
}).catch(err => {
  console.error('Migration failed:', err)
  process.exit(1)
})
