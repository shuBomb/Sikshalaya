const { Guardian, StudentGuardian, Student } = require('../server/models');

async function check() {
  try {
    const userId = 52;
    const guardian = await Guardian.findOne({ where: { userId } });
    console.log('Guardian found:', guardian ? guardian.toJSON() : 'NULL');
    if (guardian) {
      const links = await StudentGuardian.findAll({
        where: { guardianId: guardian.id },
        include: [{ model: Student, required: false }]
      });
      console.log('Number of links found:', links.length);
      for (const link of links) {
        console.log('Link:', link.toJSON());
        if (link.Student) {
          console.log('Student schoolId:', link.Student.schoolId, 'isActive:', link.Student.isActive);
        } else {
          console.log('Student not found for studentId:', link.studentId);
        }
      }
    }
  } catch (err) {
    console.error('Error:', err);
  }
}

check();
