const { Op } = require('sequelize')
const { Student, Class, Teacher, SchoolSettings, User, Guardian } = require('../models')

const { sequelize } = require('../config/db')

const {
  findOrCreateParentUser,
  findOrCreateGuardian,
  linkStudentGuardian,
} = require('../services/guardianService')
const { normalizePhone } = require('../utils/phone')
const studentProvisioningService = require('../services/studentProvisioningService')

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

exports.getStudents = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, search, classId, status = 'active' } = req.query

    // Correction 2 - Status Validation
    if (status !== 'active' && status !== 'inactive' && status !== 'all') {
      return res.status(400).json({ success: false, message: 'Invalid status filter' })
    }

    const where = { ...schoolWhere(req) }
    if (status === 'active') {
      where.isActive = true
    } else if (status === 'inactive') {
      where.isActive = false
    } // if 'all', do not append isActive filter

    if (classId) where.classId = classId
    if (search) where.name = { [Op.like]: `%${search}%` }

    const offset = (page - 1) * limit
    const { rows, count } = await Student.findAndCountAll({
      where, offset, limit: Number(limit),
      order: [['name', 'ASC']],
      include: [
        { model: Class, attributes: ['name', 'section'], required: false },
        {
          model: Guardian,
          as: 'guardians',
          required: false,
          include: [{ model: User, as: 'user', required: false }]
        }
      ],
    })

    const mappedRows = rows.map(student => {
      const studentJson = student.toJSON()
      const primaryGuardian = studentJson.guardians && studentJson.guardians[0]
      if (primaryGuardian) {
        studentJson.guardianName = primaryGuardian.name || studentJson.guardianName
        studentJson.guardianPhone = primaryGuardian.phone || studentJson.guardianPhone
        studentJson.guardianEmail = (primaryGuardian.user && primaryGuardian.user.email) || primaryGuardian.email || studentJson.guardianEmail
        if (primaryGuardian.StudentGuardian) {
          studentJson.guardianRelation = primaryGuardian.StudentGuardian.relation || studentJson.guardianRelation
        }
      }
      return studentJson
    })

    res.json({ success: true, data: mappedRows, total: count })
  } catch (err) {
    next(err)
  }
}

exports.getStudent = async (req, res) => {
  const student = await Student.findByPk(req.params.id, {
    include: [
      { model: Class, attributes: ['name', 'section'], required: false },
      {
        model: Guardian,
        as: 'guardians',
        required: false,
        include: [{ model: User, as: 'user', required: false }]
      }
    ],
  })
  if (!student) return res.status(404).json({ success: false, message: 'Student not found' })

  const studentJson = student.toJSON()
  const primaryGuardian = studentJson.guardians && studentJson.guardians[0]
  if (primaryGuardian) {
    studentJson.guardianName = primaryGuardian.name || studentJson.guardianName
    studentJson.guardianPhone = primaryGuardian.phone || studentJson.guardianPhone
    studentJson.guardianEmail = (primaryGuardian.user && primaryGuardian.user.email) || primaryGuardian.email || studentJson.guardianEmail
    if (primaryGuardian.StudentGuardian) {
      studentJson.guardianRelation = primaryGuardian.StudentGuardian.relation || studentJson.guardianRelation
    }
  }

  res.json({ success: true, data: studentJson })
}

exports.createStudent = async (req, res, next) => {
  const transaction = await sequelize.transaction()
  try {
    const schoolId =
      req.user.role === 'superadmin'
        ? (req.body.schoolId || req.user.schoolId)
        : req.user.schoolId

    const { schoolId: _ignored, ...rest } = req.body

    const student = await studentProvisioningService.provisionStudent(rest, {
      schoolId,
      transaction,
    })

    await transaction.commit()

    res.status(201).json({
      success: true,
      data: student,
    })
  } catch (error) {
    await transaction.rollback()
    console.error('Student creation failed:', error)
    if (error.message === 'Validation failed') {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: error.validationErrors
      })
    }
    next(error)
  }
}

exports.bulkCreateStudents = async (req, res, next) => {
  try {
    const schoolId =
      req.user.role === 'superadmin'
        ? (req.body.schoolId || req.user.schoolId)
        : req.user.schoolId

    const students = req.body.students || []
    const successes = []
    const failures = []
    const batchAdmissionNos = new Set()

    for (let i = 0; i < students.length; i++) {
      const row = i + 1
      const studentData = students[i]
      const name = studentData.name || `Row ${row}`

      const admissionNo = studentData.admissionNo ? String(studentData.admissionNo).trim() : ''
      if (admissionNo && batchAdmissionNos.has(admissionNo)) {
        failures.push({
          row,
          name,
          errors: [{ field: 'admissionNo', reason: `Duplicate admission number '${admissionNo}' within the uploaded batch` }]
        })
        continue
      }
      if (admissionNo) {
        batchAdmissionNos.add(admissionNo)
      }

      const transaction = await sequelize.transaction()
      try {
        const student = await studentProvisioningService.provisionStudent(studentData, {
          schoolId,
          transaction
        })
        await transaction.commit()
        successes.push({
          row,
          studentId: student.id,
          name: student.name,
          admissionNo: student.admissionNo
        })
      } catch (error) {
        await transaction.rollback()
        console.error(`Bulk import row ${row} failed:`, error.message)
        failures.push({
          row,
          name,
          errors: error.validationErrors || [{ field: 'general', reason: error.message }]
        })
      }
    }

    res.status(200).json({
      success: true,
      totalRows: students.length,
      successCount: successes.length,
      failedCount: failures.length,
      successes,
      failures
    })
  } catch (err) {
    next(err)
  }
}

exports.previewBulkImport = async (req, res, next) => {
  try {
    const schoolId =
      req.user.role === 'superadmin'
        ? (req.body.schoolId || req.user.schoolId)
        : req.user.schoolId

    const students = req.body.students || []
    const plan = await studentProvisioningService.previewProvisionStudent(students, schoolId)

    res.status(200).json({
      success: true,
      ...plan
    })
  } catch (err) {
    next(err)
  }
}

exports.updateStudent = async (req, res, next) => {
  const { StudentGuardian, User, Guardian } = require('../models')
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

    // Find the existing relation link
    const existingRelation = await StudentGuardian.findOne({
      where: { studentId: student.id },
      transaction
    })

    let guardian = null
    let parentUser = null
    if (existingRelation) {
      guardian = await Guardian.findByPk(existingRelation.guardianId, { transaction })
      if (guardian) {
        parentUser = await User.findByPk(guardian.userId, { transaction })
      }
    }

    // Normalize phone and email
    const newPhone = rest.guardianPhone ? normalizePhone(rest.guardianPhone) : null
    if (newPhone) rest.guardianPhone = newPhone
    const newEmail = rest.guardianEmail && rest.guardianEmail.trim() ? rest.guardianEmail.trim().toLowerCase() : null
    if (newEmail) rest.guardianEmail = newEmail

    if (guardian && parentUser) {
      // 1. Check phone conflict with other accounts
      const currentPhone = guardian.phone ? normalizePhone(guardian.phone) : ''
      const isPhoneChanged = newPhone && newPhone !== currentPhone
      if (isPhoneChanged) {
        const duplicateUser = await User.findOne({
          where: {
            phone: newPhone,
            id: { [Op.ne]: parentUser.id }
          },
          transaction
        })
        const duplicateGuardian = await Guardian.findOne({
          where: {
            phone: newPhone,
            id: { [Op.ne]: guardian.id }
          },
          transaction
        })
        if (duplicateUser || duplicateGuardian) {
          await transaction.rollback()
          return res.status(400).json({
            success: false,
            message: 'This phone number is already registered to another user'
          })
        }
      }

      // 2. Check email conflict with other accounts
      const currentEmail = parentUser.email ? parentUser.email.trim().toLowerCase() : ''
      const isEmailChanged = newEmail && newEmail !== currentEmail
      if (isEmailChanged) {
        const duplicateEmail = await User.findOne({
          where: {
            email: newEmail,
            id: { [Op.ne]: parentUser.id }
          },
          transaction
        })
        if (duplicateEmail) {
          await transaction.rollback()
          return res.status(400).json({
            success: false,
            message: 'This email address is already registered to another user'
          })
        }
      }

      // 3. Update existing records in-place
      const userUpdates = { name: rest.guardianName || parentUser.name }
      if (newPhone) userUpdates.phone = newPhone
      if (newEmail) userUpdates.email = newEmail
      await parentUser.update(userUpdates, { transaction })

      const guardianUpdates = { name: rest.guardianName || guardian.name }
      if (newPhone) guardianUpdates.phone = newPhone
      if (newEmail) guardianUpdates.email = newEmail
      await guardian.update(guardianUpdates, { transaction })

      if (rest.guardianRelation) {
        await existingRelation.update({ relation: rest.guardianRelation }, { transaction })
      }

      // Sync denormalized fields across all Student records linked to this Guardian
      const links = await StudentGuardian.findAll({
        where: { guardianId: guardian.id },
        transaction
      })
      const studentIds = links.map(l => l.studentId)
      if (studentIds.length > 0) {
        await Student.update(
          {
            guardianPhone: newPhone || guardian.phone,
            guardianEmail: newEmail || guardian.email,
            guardianName: rest.guardianName || guardian.name
          },
          {
            where: { id: studentIds },
            transaction
          }
        )
      }

      // 4. Log activity
      const { logActivity } = require('../services/activityService')
      await logActivity(
        req,
        'update_guardian',
        `Updated guardian details for student ${student.name}`,
        {
          studentId: student.id,
          studentName: student.name,
          guardianId: guardian.id,
          phone: newPhone || guardian.phone,
          email: newEmail || guardian.email,
          schoolId: student.schoolId
        },
        { transaction }
      )
    } else {
      // No guardian linked yet: perform standard find-or-create link flow
      if (newPhone) {
        // Check conflicts before creating new accounts
        const duplicateUser = await User.findOne({
          where: { phone: newPhone },
          transaction
        })
        const duplicateGuardian = await Guardian.findOne({
          where: { phone: newPhone },
          transaction
        })
        if (duplicateUser || duplicateGuardian) {
          await transaction.rollback()
          return res.status(400).json({
            success: false,
            message: 'This phone number is already registered to another user'
          })
        }

        if (newEmail) {
          const duplicateEmail = await User.findOne({
            where: { email: newEmail },
            transaction
          })
          if (duplicateEmail) {
            await transaction.rollback()
            return res.status(400).json({
              success: false,
              message: 'This email address is already registered to another user'
            })
          }
        }

        const targetParentUser = await findOrCreateParentUser({
          name: rest.guardianName || 'Parent',
          phone: newPhone,
          email: newEmail,
          transaction
        })

        const targetGuardian = await findOrCreateGuardian({
          userId: targetParentUser.id,
          name: rest.guardianName || 'Parent',
          phone: newPhone,
          email: newEmail,
          transaction
        })

        if (existingRelation) {
          await existingRelation.destroy({ transaction })
        }

        await linkStudentGuardian({
          studentId: student.id,
          guardianId: targetGuardian.id,
          relation: rest.guardianRelation || 'Guardian',
          transaction
        })
      }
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

exports.getDeletePreview = async (req, res, next) => {
  try {
    const student = await Student.findByPk(req.params.id)
    if (!student) return res.status(404).json({ success: false, message: 'Student not found' })

    const { canDeleteStudent } = require('../services/deleteValidationService')
    const validation = await canDeleteStudent(student.id)

    res.json({
      success: true,
      attendanceCount: validation.attendanceCount,
      marksCount: validation.marksCount,
      feesCount: validation.feesCount,
      behaviourCount: validation.behaviourCount,
      guardianLinksCount: validation.guardianLinksCount
    })
  } catch (err) {
    next(err)
  }
}

exports.deleteStudent = async (req, res, next) => {
  const t = await sequelize.transaction()

  try {
    const student = await Student.findByPk(req.params.id, { transaction: t })
    if (!student) {
      await t.rollback()
      return res.status(404).json({ success: false, message: 'Student not found' })
    }

    if (student.isActive === false) {
      await t.commit()
      return res.json({ success: true, message: 'Student already inactive' })
    }

    // 1. Soft delete/deactivate student
    await student.update({ isActive: false }, { transaction: t })

    await t.commit()
    res.json({ success: true, message: 'Student deactivated successfully' })
  } catch (error) {
    if (t && !t.finished) {
      await t.rollback()
    }
    next(error)
  }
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

exports.restoreStudent = async (req, res, next) => {
  const transaction = await sequelize.transaction()
  try {
    const student = await Student.findOne({
      where: {
        id: req.params.id,
        ...schoolWhere(req)
      },
      transaction
    })
    if (!student) {
      await transaction.rollback()
      return res.status(404).json({ success: false, message: 'Student not found' })
    }

    if (student.isActive === true) {
      await transaction.commit()
      return res.json({ success: true, message: 'Student already active' })
    }

    await student.update({ isActive: true }, { transaction })

    const { logActivity } = require('../services/activityService')
    await logActivity(
      req,
      'restore_student',
      `Restored student ${student.name}`,
      {
        studentId: student.id,
        studentName: student.name,
        schoolId: student.schoolId,
        restoredBy: req.user.id
      },
      { transaction }
    )

    await transaction.commit()
    res.json({ success: true, message: 'Student restored successfully' })
  } catch (error) {
    if (transaction && !transaction.finished) {
      await transaction.rollback()
    }
    next(error)
  }
}
