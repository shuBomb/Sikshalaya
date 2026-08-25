const { Student } = require('../models')
const { sequelize } = require('../config/db')

async function run() {
  await sequelize.authenticate()
  const students = await Student.findAll()
  for (const student of students) {
    await student.update({
      academicsPct: Math.floor(Math.random() * (95 - 60 + 1)) + 60, // 60-95
      punctualityPct: Math.floor(Math.random() * (100 - 80 + 1)) + 80, // 80-100
      behaviourScore: Math.floor(Math.random() * (100 - 75 + 1)) + 75, // 75-100
    })
  }
  console.log('Metrics seeded successfully')
  process.exit(0)
}
run()
