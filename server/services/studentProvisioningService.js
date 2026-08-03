const { User, Guardian, Student, StudentGuardian, Class, StudentFinancialAccount } = require('../models')
const { normalizePhone } = require('../utils/phone')
const {
  findOrCreateParentUser,
  findOrCreateGuardian,
  linkStudentGuardian,
} = require('./guardianService')

/**
 * Validates the student fields and normalises phone/email formats.
 */
async function validateStudentPayload(data, schoolId) {
  const errors = []

  const name = data.name ? String(data.name).trim() : ''
  const admissionNo = data.admissionNo ? String(data.admissionNo).trim() : ''
  const classId = data.classId
  const guardianPhone = data.guardianPhone ? String(data.guardianPhone).trim() : ''
  const guardianName = data.guardianName ? String(data.guardianName).trim() : ''
  const guardianEmail = data.guardianEmail ? String(data.guardianEmail).trim() : ''

  if (!name) {
    errors.push({ field: 'name', reason: 'Student name is required' })
  }

  if (!admissionNo) {
    errors.push({ field: 'admissionNo', reason: 'Admission number is required' })
  }

  if (!classId) {
    errors.push({ field: 'classId', reason: 'Class ID is required' })
  } else {
    const cls = await Class.findOne({ where: { id: classId, schoolId } })
    if (!cls) {
      errors.push({ field: 'classId', reason: `Class ID ${classId} does not exist in this school` })
    }
  }

  if (!guardianPhone) {
    errors.push({ field: 'guardianPhone', reason: 'Guardian phone is required' })
  } else {
    const normalizedPhone = normalizePhone(guardianPhone)
    const phoneRegex = /^\+[1-9]\d{9,14}$/
    if (!phoneRegex.test(normalizedPhone)) {
      errors.push({ field: 'guardianPhone', reason: 'Invalid guardian phone format (must be a valid phone number)' })
    }
  }

  if (!guardianName) {
    errors.push({ field: 'guardianName', reason: 'Guardian name is required' })
  }

  let normalizedEmail = null
  if (guardianEmail) {
    normalizedEmail = guardianEmail.toLowerCase()
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(normalizedEmail)) {
      errors.push({ field: 'guardianEmail', reason: 'Invalid guardian email format' })
    } else {
      const normalizedPhone = normalizePhone(guardianPhone)
      const emailConflict = await User.findOne({ where: { email: normalizedEmail } })
      if (emailConflict && emailConflict.phone !== normalizedPhone) {
        errors.push({ field: 'guardianEmail', reason: 'Email is already in use by another user account with a different phone number' })
      }
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    normalized: {
      name,
      admissionNo,
      classId,
      guardianPhone: normalizePhone(guardianPhone),
      guardianName,
      guardianEmail: normalizedEmail,
      rollNo: data.rollNo === '' || data.rollNo === undefined ? null : data.rollNo,
      dateOfBirth: data.dateOfBirth === '' || data.dateOfBirth === undefined ? null : data.dateOfBirth,
      gender: data.gender || null,
      bloodGroup: data.bloodGroup || null,
      photo: data.photo || null,
      city: data.city || null,
      state: data.state || null,
      pincode: data.pincode || null,
      guardianRelation: data.guardianRelation || 'Guardian'
    }
  }
}

/**
 * Provisions a single student, including parent User, Guardian profile, and links.
 * Runs within the provided transaction.
 */
async function provisionStudent(data, { schoolId, transaction }) {
  const valResult = await validateStudentPayload(data, schoolId)
  if (!valResult.isValid) {
    const error = new Error('Validation failed')
    error.validationErrors = valResult.errors
    throw error
  }

  const { normalized } = valResult

  // Check unique admissionNo within this school
  const existingStudent = await Student.findOne({
    where: { schoolId, admissionNo: normalized.admissionNo },
    transaction
  })
  if (existingStudent) {
    const error = new Error('Validation failed')
    error.validationErrors = [{ field: 'admissionNo', reason: `Student with admission number '${normalized.admissionNo}' already exists in this school` }]
    throw error
  }

  // Create Student
  const student = await Student.create({
    ...normalized,
    schoolId
  }, { transaction })

  // Provision Parent User
  const parentUser = await findOrCreateParentUser({
    name: normalized.guardianName,
    phone: normalized.guardianPhone,
    email: normalized.guardianEmail,
    transaction
  })

  // Provision Guardian Record
  const guardian = await findOrCreateGuardian({
    userId: parentUser.id,
    name: normalized.guardianName,
    phone: normalized.guardianPhone,
    email: normalized.guardianEmail,
    transaction
  })

  // Link Student and Guardian
  await linkStudentGuardian({
    studentId: student.id,
    guardianId: guardian.id,
    relation: normalized.guardianRelation,
    transaction
  })

  // Create Student Financial Account automatically
  await StudentFinancialAccount.create({
    studentId: student.id,
    schoolId,
    accountNumber: `ACT-${schoolId}-${student.id}`,
    status: 'ACTIVE'
  }, { transaction })

  return student
}

/**
 * Returns a resource creation preview plan for a batch of student payloads.
 * Read-only, no database writes.
 */
async function previewProvisionStudent(students, schoolId) {
  let studentsToCreate = 0
  let existingStudents = 0
  let parentUsersToCreate = 0
  let parentUsersToReuse = 0
  let guardiansToCreate = 0
  let guardiansToReuse = 0
  let siblingLinksToCreate = 0
  const validationErrors = []

  const plannedParentPhones = new Map() // phone -> 'create' | 'reuse'
  const plannedGuardianPhones = new Map() // phone -> 'create' | 'reuse'
  const batchAdmissionNos = new Set()

  for (let i = 0; i < students.length; i++) {
    const row = i + 1
    const data = students[i]

    const valResult = await validateStudentPayload(data, schoolId)
    if (!valResult.isValid) {
      valResult.errors.forEach(err => {
        validationErrors.push({
          row,
          name: data.name || `Row ${row}`,
          field: err.field,
          reason: err.reason
        })
      })
      continue
    }

    const { normalized } = valResult

    // Check duplicate admissionNo within the batch
    if (batchAdmissionNos.has(normalized.admissionNo)) {
      validationErrors.push({
        row,
        name: normalized.name,
        field: 'admissionNo',
        reason: `Duplicate admission number '${normalized.admissionNo}' within the uploaded file`
      })
      continue
    }
    batchAdmissionNos.add(normalized.admissionNo)

    // Check duplicate admissionNo in DB
    const dbStudent = await Student.findOne({
      where: { schoolId, admissionNo: normalized.admissionNo }
    })

    if (dbStudent) {
      existingStudents++
      continue
    }

    studentsToCreate++

    const phone = normalized.guardianPhone
    let isSibling = false

    // Check Parent User
    if (plannedParentPhones.has(phone)) {
      isSibling = true
    } else {
      const dbParent = await User.findOne({
        where: { role: 'parent', phone }
      })
      if (dbParent) {
        plannedParentPhones.set(phone, 'reuse')
        parentUsersToReuse++
      } else {
        plannedParentPhones.set(phone, 'create')
        parentUsersToCreate++
      }
    }

    // Check Guardian
    if (plannedGuardianPhones.has(phone)) {
      isSibling = true
    } else {
      const dbGuardian = await Guardian.findOne({ where: { phone } })
      if (dbGuardian) {
        plannedGuardianPhones.set(phone, 'reuse')
        guardiansToReuse++
        const count = await StudentGuardian.count({ where: { guardianId: dbGuardian.id } })
        if (count > 0) {
          isSibling = true
        }
      } else {
        plannedGuardianPhones.set(phone, 'create')
        guardiansToCreate++
      }
    }

    if (isSibling) {
      siblingLinksToCreate++
    }
  }

  let warning = null
  if (existingStudents > 0) {
    warning = `This import contains ${existingStudents} student(s) that already exist in this school.`
  }

  return {
    studentsToCreate,
    existingStudents,
    parentUsersToCreate,
    parentUsersToReuse,
    guardiansToCreate,
    guardiansToReuse,
    siblingLinksToCreate,
    validationErrors,
    warning
  }
}

module.exports = {
  validateStudentPayload,
  provisionStudent,
  previewProvisionStudent
}
