require('dotenv').config()
const { connectDB } = require('../config/db')
const { OtpVerification, User } = require('../models')

async function run() {
  console.log("Loading models...")
  await connectDB()
  
  console.log("Checking if OtpVerification model behaves as expected...")
  const count = await OtpVerification.count()
  console.log(`Current OtpVerification count: ${count}`)
  
  // Find a test parent phone
  const testParent = await User.findOne({ where: { role: 'parent' } })
  if (testParent) {
    console.log(`Found a test parent user with phone: ${testParent.phone}`)
  } else {
    console.log("No parent user found in DB. You may need to create/seed one or run student registration.")
  }
}

run().then(() => {
  console.log("Finished test.")
  process.exit(0)
}).catch(err => {
  console.error("Test failed:", err)
  process.exit(1)
})
