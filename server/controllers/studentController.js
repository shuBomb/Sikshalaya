const { Op } = require('sequelize')
const { Student, Class, Teacher, SchoolSettings } = require('../models')

const { sequelize } = require('../config/db')

const {
  findOrCreateParentUser,
  findOrCreateGuardian,
  linkStudentGuardian,
} = require('../services/guardianService')
const { normalizePhone } = require('../utils/phone')

const schoolWhere = (req) =>
  req.user.role === 'superadmin' ? {} : { schoolId: req.user.schoolId }

// Returns students bucketed into green / yellow / red based on combined performance
exports.getOverview = async (req, res) => {
  let where = { isActive: true }

  if (req.user.role === 'superadmin') {
    if (req.query.schoolId) where.schoolId = req.query.schoolId
  } else if (req.user.role === 'teacher') {
    // Teacher sees only their assigned class
    const teacher = await Teacher.findOne({ where: { userId: req.user.id } })
    if (!teacher) return res.json({ success: true, data: { green: [], yellow: [], red: [] } })
    const assignedClass = await Class.findOne({ where: { classTeacherId: teacher.id } })
    if (!assignedClass) return res.json({ success: true, data: { green: [], yellow: [], red: [] } })
    where.classId = assignedClass.id
    where.schoolId = req.user.schoolId
  } else {
    // Principal sees entire branch
    where.schoolId = req.user.schoolId
  }

  const students = await Student.findAll({
    where,
    attributes: ['id', 'name', 'rollNo', 'admissionNo', 'academicsPct', 'punctualityPct', 'behaviourScore', 'classId'],
    include: [{ model: Class, attributes: ['name', 'section'], required: false }],
    order: [['name', 'ASC']],
  })

  let greenThreshold = 75
  let yellowThreshold = 50
  if (where.schoolId) {
    const settings = await SchoolSettings.findOne({ where: { schoolId: where.schoolId } })
    if (settings) {
      greenThreshold = settings.greenThreshold ?? 75
      yellowThreshold = settings.yellowThreshold ?? 50
    }
  }

  const green = [], yellow = [], red = []

  for (const s of students) {
    const acad = s.academicsPct ?? 0
    const punct = s.punctualityPct ?? 0
    const behav = Math.min(100, (s.behaviourScore ?? 0) * 20) // 0-5 score → 0-100
    const combined = (acad * 0.5) + (punct * 0.25) + (behav * 0.25)

    const entry = {
      id: s.id,
      name: s.name,
      rollNo: s.rollNo,
      admissionNo: s.admissionNo,
      academicsPct: acad,
      punctualityPct: punct,
      behaviourScore: s.behaviourScore,
      combinedScore: Math.round(combined),
      class: s.Class ? `${s.Class.name} ${s.Class.section}` : null,
    }

    if (combined >= greenThreshold) green.push(entry)
    else if (combined >= yellowThreshold) yellow.push(entry)
    else red.push(entry)
  }

  res.json({ success: true, data: { green, yellow, red } })
}

exports.getStudents = async (req, res) => {
  const { page = 1, limit = 20, search, classId } = req.query
  const where = { ...schoolWhere(req), isActive: true }
  if (classId) where.classId = classId
  if (search) where.name = { [Op.like]: `%${search}%` }

  const offset = (page - 1) * limit
  const { rows, count } = await Student.findAndCountAll({
    where, offset, limit: Number(limit),
    order: [['name', 'ASC']],
    include: [{ model: Class, attributes: ['name', 'section'], required: false }],
  })
  res.json({ success: true, data: rows, total: count })
}

exports.getStudent = async (req, res) => {
  const student = await Student.findByPk(req.params.id, {
    include: [{ model: Class, attributes: ['name', 'section'], required: false }],
  })
  if (!student) return res.status(404).json({ success: false, message: 'Student not found' })
  res.json({ success: true, data: student })
}

exports.createStudent = async (req, res) => {

  const transaction = await sequelize.transaction()

  try {

    const schoolId =
      req.user.role === 'superadmin'
        ? (req.body.schoolId || req.user.schoolId)
        : req.user.schoolId

    const { schoolId: _ignored, ...rest } = req.body

    //guardian info
    const guardianName = rest.guardianName
    let guardianPhone = rest.guardianPhone
    const guardianEmail = rest.guardianEmail
    const guardianRelation = rest.guardianRelation

    if (guardianPhone) {
      guardianPhone = normalizePhone(guardianPhone)
      rest.guardianPhone = guardianPhone
    }

    if (rest.classId === '') rest.classId = null
    if (rest.rollNo === '') rest.rollNo = null
    if (rest.dateOfBirth === '') rest.dateOfBirth = null

    const student = await Student.create(
      {
        ...rest,
        schoolId,
      },
      {
        transaction,
      }
    )

    // create Parent User
    let parentUser = null
    if (guardianPhone && guardianPhone.trim()) {
      parentUser = await findOrCreateParentUser({
        name: guardianName || 'Parent',
        phone: guardianPhone,
        email: guardianEmail,
        transaction,
      })
    }

    // Create Guardian Record
    let guardian = null
    if (parentUser) {
      guardian = await findOrCreateGuardian({
        userId: parentUser.id,
        name: guardianName || 'Parent',
        phone: guardianPhone,
        email: guardianEmail,
        transaction,
      })
    }

    // create relation record
    if (guardian) {
      await linkStudentGuardian({
        studentId: student.id,
        guardianId: guardian.id,
        relation: guardianRelation || 'Guardian',
        transaction,
      })
    }


    await transaction.commit()

    res.status(201).json({
      success: true,
      data: student,
    })

  } catch (error) {

    await transaction.rollback()
    console.error('Student creation failed:', error)

    throw error
  }
}

// exports.createStudent = async (req, res) => {
//   // Always enforce schoolId from the authenticated user — never trust client-supplied value
//   const schoolId = req.user.role === 'superadmin' ? (req.body.schoolId || req.user.schoolId) : req.user.schoolId
//   const { schoolId: _ignored, ...rest } = req.body
//   if (rest.classId === '') rest.classId = null
//   if (rest.rollNo === '') rest.rollNo = null
//   if (rest.dateOfBirth === '') rest.dateOfBirth = null
//   const student = await Student.create({ ...rest, schoolId })
//   res.status(201).json({ success: true, data: student })
// }

exports.bulkCreateStudents = async (req, res) => {
  const schoolId = req.user.role === 'superadmin' ? (req.body.schoolId || req.user.schoolId) : req.user.schoolId
  const students = req.body.students || []

  const created = []
  for (let i = 0; i < students.length; i++) {
    const s = students[i]
    const { schoolId: _ignored, ...rest } = s
    if (rest.classId === '') rest.classId = null
    if (rest.rollNo === '') rest.rollNo = null
    if (rest.dateOfBirth === '') rest.dateOfBirth = null
    if (!rest.admissionNo || rest.admissionNo.trim() === '') {
      rest.admissionNo = `ADM-${Date.now().toString(36).toUpperCase()}-${i}`
    }
    try {
      const st = await Student.create({ ...rest, schoolId })
      created.push(st)
    } catch (e) {
      // ignore individual failures for bulk
      console.error('Bulk import error for student:', rest.name, e.message)
    }
  }
  res.status(201).json({ success: true, count: created.length })
}

exports.updateStudent = async (req, res, next) => {
  const { StudentGuardian } = require('../models')
  const transaction = await sequelize.transaction()
  try {
    const student = await Student.findByPk(req.params.id, { transaction })
    if (!student) {
      await transaction.rollback()
      return res.status(404).json({ success: false, message: 'Student not found' })
    }

    // Principals cannot move a student to a different school
    const { schoolId: _ignored, ...rest } = req.body
    if (rest.classId === '') rest.classId = null
    if (rest.rollNo === '') rest.rollNo = null
    if (rest.dateOfBirth === '') rest.dateOfBirth = null

    let guardianPhoneChanged = false
    let newPhone = null
    let oldPhone = student.guardianPhone ? normalizePhone(student.guardianPhone) : null

    if (rest.guardianPhone) {
      newPhone = normalizePhone(rest.guardianPhone)
      rest.guardianPhone = newPhone
      if (newPhone !== oldPhone) {
        guardianPhoneChanged = true
      }
    }

    if (guardianPhoneChanged) {
      // 1. Create/find new Parent User record
      const parentUser = await findOrCreateParentUser({
        name: rest.guardianName || 'Parent',
        phone: newPhone,
        email: rest.guardianEmail,
        transaction
      })

      // 2. Create/find new Guardian record
      const newGuardian = await findOrCreateGuardian({
        userId: parentUser.id,
        name: rest.guardianName || 'Parent',
        phone: newPhone,
        email: rest.guardianEmail,
        transaction
      })

      // 3. Resolve and remove old StudentGuardian link by studentId
      const existingRelation = await StudentGuardian.findOne({
        where: { studentId: student.id },
        transaction
      })

      let oldGuardianId = null
      if (existingRelation) {
        oldGuardianId = existingRelation.guardianId
        await StudentGuardian.destroy({
          where: { studentId: student.id, guardianId: oldGuardianId },
          transaction
        })
      }

      // 4. Link new guardian using linkStudentGuardian
      await linkStudentGuardian({
        studentId: student.id,
        guardianId: newGuardian.id,
        relation: rest.guardianRelation || 'Guardian',
        transaction
      })

      // 5. Log activity with transaction
      const { logActivity } = require('../services/activityService')
      await logActivity(
        req,
        'reassigned_guardian',
        `Reassigned guardian for student ${student.name} from ${oldPhone || 'None'} to ${newPhone}`,
        {
          studentId: student.id,
          studentName: student.name,
          oldGuardianId,
          oldPhone,
          newGuardianId: newGuardian.id,
          newPhone,
          schoolId: student.schoolId
        },
        { transaction }
      )
    }

    await student.update(rest, { transaction })
    await transaction.commit()

    res.json({ success: true, data: student })
  } catch (error) {
    if (transaction && !transaction.finished) {
      await transaction.rollback()
    }
    next(error)
  }
}

exports.deleteStudent = async (req, res) => {
  const student = await Student.findByPk(req.params.id)
  if (!student) return res.status(404).json({ success: false, message: 'Student not found' })
  await student.update({ isActive: false })
  res.json({ success: true, message: 'Student deactivated' })
}

exports.getUnderperformers = async (req, res) => {
  const { schoolId, classNum, section } = req.query
  const where = {
    ...schoolWhere(req),
    isActive: true,
    isUnderperformer: true,
  }
  if (schoolId && req.user.role === 'superadmin') where.schoolId = schoolId
  if (classNum) where.classNum = classNum
  if (section) where.section = section

  const students = await Student.findAll({
    where,
    order: [['name', 'ASC']],
    include: [{ model: Class, attributes: ['name', 'section'], required: false }],
  })
  res.json({ success: true, data: students })
}

exports.acknowledgeUnderperformer = async (req, res) => {
  const student = await Student.findByPk(req.params.id)
  if (!student) return res.status(404).json({ success: false, message: 'Student not found' })
  await student.update({ acknowledgedAt: new Date() })
  res.json({ success: true })
}

exports.getMetrics = async (req, res) => {
  const student = await Student.findByPk(req.params.id, {
    attributes: ['id', 'name', 'academicsPct', 'punctualityPct', 'behaviourScore', 'isUnderperformer', 'underperformerDims', 'metricsComputedAt'],
  })
  if (!student) return res.status(404).json({ success: false, message: 'Student not found' })
  res.json({ success: true, data: student })
}
