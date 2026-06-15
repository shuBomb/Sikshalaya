const { User, Guardian, Student, StudentGuardian, School, Class } = require('../models')

/**
 * Helper to fetch session data consistently for parents and their children.
 * @param {number} userId - The parent user ID
 */
const getParentSessionData = async (userId) => {
  const user = await User.findByPk(userId, {
    attributes: ['id', 'name', 'email', 'role', 'phone', 'avatar']
  })
  if (!user) return null

  let guardian = await Guardian.findOne({ where: { userId } })
  // Auto-provision guardian profile if missing
  if (!guardian) {
    guardian = await Guardian.create({
      userId: user.id,
      name: user.name,
      phone: user.phone,
      email: user.email,
      profileCompleted: false,
      isActive: true
    })
  }

  let childrenData = []
  let selectedChildId = null
  let hasChildren = false

  if (guardian) {
    const links = await StudentGuardian.findAll({
      where: { guardianId: guardian.id },
      include: [
        {
          model: Student,
          where: { isActive: true },
          required: true,
          include: [
            { model: School, attributes: ['id', 'name', 'city'] },
            { model: Class, attributes: ['id', 'name', 'section'] }
          ]
        }
      ]
    })

    childrenData = links.map(link => {
      const student = link.Student
      if (!student) return null
      return {
        id: student.id,
        name: student.name,
        photo: student.photo || null,
        className: student.Class ? `${student.Class.name}-${student.Class.section}` : null,
        relation: link.relation,
        school: student.School ? {
          id: student.School.id,
          name: student.School.name,
          city: student.School.city
        } : null
      }
    }).filter(Boolean)

    if (childrenData.length > 0) {
      hasChildren = true
      selectedChildId = childrenData[0].id
    }
  }

  return { user, guardian, children: childrenData, selectedChildId, hasChildren }
}

module.exports = {
  getParentSessionData
}
