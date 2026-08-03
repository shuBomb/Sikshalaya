const { Op } = require('sequelize')
const { Student, School, Class, StudentGuardian, Notice, Mark, Assessment, Attendance, Fee, BehaviourLog, BehaviourMetric, Teacher } = require('../models')
const { getParentSessionData } = require('../services/parentSessionService')

// 1. GET /api/parent/children
exports.getChildren = async (req, res, next) => {
  try {
    const data = await getParentSessionData(req.user.id)
    if (!data) {
      return res.status(404).json({ success: false, message: 'Parent session not found' })
    }
    res.json({ success: true, children: data.children })
  } catch (err) {
    next(err)
  }
}

// 2. GET /api/parent/child/:studentId
exports.getChildProfile = async (req, res, next) => {
  try {
    const student = await Student.findByPk(req.studentId, {
      include: [
        { model: School, attributes: ['id', 'name', 'city', 'state', 'phone'] },
        {
          model: Class,
          attributes: ['id', 'name', 'section', 'classTeacherId'],
          include: [
            {
              model: Teacher,
              as: 'classTeacher',
              attributes: ['id', 'name']
            }
          ]
        }
      ]
    })
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found' })
    }

    const relationLink = await StudentGuardian.findOne({
      where: { guardianId: req.guardianId, studentId: req.studentId }
    })

    res.json({
      success: true,
      data: {
        student: {
          id: student.id,
          name: student.name,
          admissionNo: student.admissionNo,
          dateOfBirth: student.dateOfBirth,
          gender: student.gender,
          bloodGroup: student.bloodGroup,
          photo: student.photo || null,
          schoolId: student.schoolId,
          classId: student.classId,
          section: student.section,
          rollNo: student.rollNo,
          School: student.School ? { name: student.School.name, city: student.School.city } : null,
          Class: student.Class ? {
            name: student.Class.name,
            section: student.Class.section,
            classTeacher: student.Class.classTeacher ? {
              id: student.Class.classTeacher.id,
              name: student.Class.classTeacher.name
            } : null
          } : null
        },
        relation: relationLink ? relationLink.relation : 'Guardian'
      }
    })
  } catch (err) {
    next(err)
  }
}

// 3. GET /api/parent/child/:studentId/dashboard
exports.getChildDashboard = async (req, res, next) => {
  try {
    const student = await Student.findByPk(req.studentId, {
      attributes: ['id', 'schoolId', 'classId', 'academicsPct', 'punctualityPct', 'behaviourScore', 'isUnderperformer', 'underperformerDims']
    })

    // Fetch latest 5 active notices for the school, targeted at parents/all
    const recentNotices = await Notice.findAll({
      where: {
        schoolId: student.schoolId,
        isActive: true,
        audience: {
          [Op.in]: [
            'ALL', 'PARENTS',
            'Parents', 'All', 'All parents', 'Students & Parents', 'parents', 'all', 'all parents', 'students & parents'
          ]
        },
        [Op.or]: [
          { expiresAt: null },
          { expiresAt: { [Op.gt]: new Date() } }
        ]
      },
      attributes: ['id', 'title', 'body', 'priority', 'createdAt'],
      order: [['createdAt', 'DESC']],
      limit: 5
    })

    // Fetch latest 3 published or completed assessments/marks
    const recentMarks = await Mark.findAll({
      where: { studentId: req.studentId },
      include: [
        {
          model: Assessment,
          where: { status: { [Op.in]: ['completed', 'published'] } },
          attributes: ['id', 'title', 'subjectId', 'maxMarks', 'type', 'conductedOn']
        }
      ],
      order: [[Assessment, 'conductedOn', 'DESC']],
      limit: 3
    })

    const recentAssessments = recentMarks.map(m => {
      const ass = m.Assessment
      return {
        assessmentId: ass.id,
        title: ass.title,
        subjectId: ass.subjectId,
        marksObtained: m.isAbsent ? 'Absent' : m.marksObtained,
        maxMarks: ass.maxMarks,
        conductedOn: ass.conductedOn
      }
    })

    res.json({
      success: true,
      metrics: {
        academicsPct: student.academicsPct != null ? Number(student.academicsPct.toFixed(2)) : null,
        punctualityPct: student.punctualityPct != null ? Number(student.punctualityPct.toFixed(2)) : null,
        behaviourScore: student.behaviourScore != null ? Number(student.behaviourScore.toFixed(2)) : null,
        isUnderperformer: student.isUnderperformer,
        underperformerDims: student.underperformerDims || []
      },
      recentNotices,
      recentAssessments
    })
  } catch (err) {
    next(err)
  }
}

// 4. GET /api/parent/child/:studentId/attendance
exports.getChildAttendance = async (req, res, next) => {
  try {
    const student = await Student.findByPk(req.studentId, {
      attributes: ['id', 'schoolId', 'classId']
    })

    const { startDate, endDate } = req.query
    const whereClause = {
      classId: student.classId,
      schoolId: student.schoolId
    }

    if (startDate && endDate) {
      whereClause.date = { [Op.between]: [startDate, endDate] }
    }

    const sessions = await Attendance.findAll({
      where: whereClause,
      order: [['date', 'DESC']]
    })

    let present = 0
    let absent = 0
    let late = 0
    const history = []

    for (const s of sessions) {
      const records = s.records || []
      const match = records.find(r => String(r.studentId) === String(req.studentId))
      if (match) {
        if (match.status === 'present') present++
        else if (match.status === 'absent') absent++
        else if (match.status === 'late') late++

        history.push({
          date: s.date,
          status: match.status
        })
      }
    }

    const total = present + absent + late
    const percentage = total > 0 ? ((present + 0.5 * late) / total) * 100 : 100

    res.json({
      success: true,
      percentage: Number(percentage.toFixed(2)),
      totals: {
        total,
        present,
        absent,
        late
      },
      history
    })
  } catch (err) {
    next(err)
  }
}

// 5. GET /api/parent/child/:studentId/fees
exports.getChildFees = async (req, res, next) => {
  try {
    const fees = await Fee.findAll({
      where: { studentId: req.studentId },
      order: [['dueDate', 'DESC']]
    })

    let totalAmount = 0
    let paidAmount = 0
    let pendingAmount = 0
    let overdueAmount = 0

    const formattedFees = fees.map(f => {
      const tot = parseFloat(f.totalAmount || 0)
      const paid = parseFloat(f.paidAmount || 0)
      totalAmount += tot
      paidAmount += paid

      if (f.status === 'overdue') {
        overdueAmount += (tot - paid)
      } else if (f.status === 'pending') {
        pendingAmount += (tot - paid)
      }

      return {
        id: f.id,
        term: f.term,
        dueDate: f.dueDate,
        totalAmount: tot,
        paidAmount: paid,
        status: f.status,
        items: f.items || []
      }
    })

    res.json({
      success: true,
      summary: {
        totalAmount: Number(totalAmount.toFixed(2)),
        paidAmount: Number(paidAmount.toFixed(2)),
        pendingAmount: Number(pendingAmount.toFixed(2)),
        overdueAmount: Number(overdueAmount.toFixed(2))
      },
      fees: formattedFees
    })
  } catch (err) {
    next(err)
  }
}

// 6. GET /api/parent/child/:studentId/assessments
exports.getChildAssessments = async (req, res, next) => {
  try {
    const marks = await Mark.findAll({
      where: { studentId: req.studentId },
      include: [
        {
          model: Assessment,
          where: { status: { [Op.in]: ['completed', 'published'] } },
          attributes: ['id', 'title', 'subjectId', 'type', 'maxMarks', 'passMarks', 'conductedOn']
        }
      ],
      order: [[Assessment, 'conductedOn', 'DESC']]
    })

    const assessments = marks.map(m => {
      const ass = m.Assessment
      const max = ass.maxMarks || 100
      const obtained = m.isAbsent ? null : m.marksObtained
      const pct = obtained != null ? (obtained / max) * 100 : null
      const passed = m.isAbsent ? false : (obtained != null && obtained >= (ass.passMarks || 0))

      return {
        markId: m.id,
        assessmentId: ass.id,
        title: ass.title,
        subjectId: ass.subjectId,
        type: ass.type,
        conductedOn: ass.conductedOn,
        marksObtained: m.isAbsent ? 'Absent' : obtained,
        maxMarks: max,
        passMarks: ass.passMarks,
        isAbsent: m.isAbsent,
        passed,
        percentage: pct != null ? Number(pct.toFixed(2)) : null,
        note: m.note || null
      }
    })

    res.json({
      success: true,
      assessments
    })
  } catch (err) {
    next(err)
  }
}

// 7. GET /api/parent/child/:studentId/behaviour
exports.getChildBehaviour = async (req, res, next) => {
  try {
    const student = await Student.findByPk(req.studentId, {
      attributes: ['behaviourScore']
    })

    const logs = await BehaviourLog.findAll({
      where: { studentId: req.studentId },
      include: [
        {
          model: BehaviourMetric,
          as: 'metric',
          attributes: ['id', 'name', 'category', 'kind', 'weight']
        }
      ],
      order: [['date', 'DESC'], ['createdAt', 'DESC']]
    })

    let positiveCount = 0
    let negativeCount = 0
    let totalWeightDelta = 0

    const formattedLogs = logs.map(l => {
      if (l.kind === 'positive') positiveCount++
      if (l.kind === 'negative') negativeCount++
      totalWeightDelta += (l.weight || 0)

      return {
        id: l.id,
        date: l.date,
        preset: l.preset,
        note: l.note || null,
        kind: l.kind,
        weight: l.weight,
        category: l.metric ? l.metric.category : 'behaviour'
      }
    })

    res.json({
      success: true,
      behaviourScore: student ? student.behaviourScore : 85,
      summary: {
        positiveCount,
        negativeCount,
        totalWeightDelta
      },
      logs: formattedLogs
    })
  } catch (err) {
    next(err)
  }
}
