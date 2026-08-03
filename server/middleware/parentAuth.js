const { Guardian, StudentGuardian, Student } = require('../models')

exports.parentChildProtect = async (req, res, next) => {
  try {
    // 1. Explicitly verify user role is 'parent'
    if (req.user.role !== 'parent') {
      return res.status(403).json({ success: false, message: 'Access denied: Parent access required' })
    }

    // 2. Resolve studentId strictly from params.studentId or body.studentId
    const studentId = req.params.studentId || req.body.studentId
    if (!studentId) {
      return res.status(400).json({ success: false, message: 'Student ID is required' })
    }

    // 3. Find guardian associated with logged in User
    const guardian = await Guardian.findOne({ where: { userId: req.user.id } })
    if (!guardian) {
      return res.status(403).json({ success: false, message: 'Access denied: No guardian profile associated with this account' })
    }

    // 4. Verify StudentGuardian relationship exists and student is active
    const hasRelation = await StudentGuardian.findOne({
      where: {
        guardianId: guardian.id,
        studentId
      },
      include: [
        {
          model: Student,
          attributes: ['id', 'isActive'],
          required: true
        }
      ]
    })

    // 5. Reject unauthorized access
    if (!hasRelation) {
      return res.status(403).json({ success: false, message: 'Access denied: You are not authorized to access details for this student' })
    }

    if (!hasRelation.Student || !hasRelation.Student.isActive) {
      return res.status(403).json({
        success: false,
        code: 'STUDENT_NOT_ACCESSIBLE',
        reason: 'INACTIVE',
        message: 'Student profile is inactive or archived'
      })
    }

    // 6. Cache child and guardian details for downstream controllers
    req.studentId = studentId
    req.guardian = guardian
    req.guardianId = guardian.id
    next()
  } catch (err) {
    next(err)
  }
}
