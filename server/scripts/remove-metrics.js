const { Student } = require('../models')
const { sequelize } = require('../config/db')

async function run() {
  await sequelize.authenticate()
  const students = await Student.findAll()
  for (const student of students) {
    await student.update({
      academicsPct: null,
      punctualityPct: null,
      behaviourScore: null,
    })
  }
  console.log('Dummy metrics removed successfully')
  process.exit(0)
}
run()
