const { LeaveApplication, Teacher, User } = require('../models')
const { Op } = require('sequelize')

exports.createLeaveApplication = async (req, res, next) => {
  try {
    const { leaveType, startDate, endDate, reason } = req.body
    
    // Assumes req.user is populated by auth middleware
    // We need to find the teacher associated with this user
    const teacher = await Teacher.findOne({ where: { userId: req.user.id } })
    if (!teacher) {
      return res.status(404).json({ success: false, message: 'Teacher profile not found' })
    }

    // Check for overlapping dates
    const existingLeave = await LeaveApplication.findOne({
      where: {
        teacherId: teacher.id,
        status: { [Op.in]: ['Pending', 'Approved'] },
        startDate: { [Op.lte]: endDate },
        endDate: { [Op.gte]: startDate }
      }
    })

    if (existingLeave) {
      return res.status(400).json({ 
        success: false, 
        message: 'A leave request already exists for these dates.' 
      })
    }

    const application = await LeaveApplication.create({
      schoolId: req.user.schoolId,
      teacherId: teacher.id,
      leaveType,
      startDate,
      endDate,
      reason,
      status: 'Pending'
    })

    res.status(201).json({ success: true, data: application })
  } catch (error) {
    next(error)
  }
}

exports.getLeaveApplications = async (req, res, next) => {
  try {
    const { status, teacherId } = req.query
    const whereClause = { schoolId: req.user.schoolId }
    
    if (status) whereClause.status = status
    if (teacherId) whereClause.teacherId = teacherId

    const applications = await LeaveApplication.findAll({
      where: whereClause,
      include: [
        {
          model: Teacher,
          as: 'teacher',
          attributes: ['id', 'name', 'employeeId']
        }
      ],
      order: [['createdAt', 'DESC']]
    })

    res.status(200).json({ success: true, data: applications })
  } catch (error) {
    next(error)
  }
}

exports.getMyLeaveApplications = async (req, res, next) => {
  try {
    const teacher = await Teacher.findOne({ where: { userId: req.user.id } })
    if (!teacher) {
      return res.status(404).json({ success: false, message: 'Teacher profile not found' })
    }

    const applications = await LeaveApplication.findAll({
      where: { 
        schoolId: req.user.schoolId,
        teacherId: teacher.id
      },
      order: [['createdAt', 'DESC']]
    })

    res.status(200).json({ success: true, data: applications })
  } catch (error) {
    next(error)
  }
}

exports.updateLeaveApplicationStatus = async (req, res, next) => {
  try {
    const { id } = req.params
    const { status, adminComments } = req.body

    const application = await LeaveApplication.findOne({
      where: { id, schoolId: req.user.schoolId }
    })

    if (!application) {
      return res.status(404).json({ success: false, message: 'Leave application not found' })
    }

    application.status = status
    if (adminComments !== undefined) {
      application.adminComments = adminComments
    }
    await application.save()

    res.status(200).json({ success: true, data: application })
  } catch (error) {
    next(error)
  }
}
