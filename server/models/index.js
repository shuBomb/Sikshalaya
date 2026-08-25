const User = require('./User')
const School = require('./School')
const Student = require('./Student')
const Guardian = require('./Guardian')
const StudentGuardian = require('./StudentGuardian')
const Teacher = require('./Teacher')
const Class = require('./Class')
const Attendance = require('./Attendance')
const Fee = require('./Fee')
const Chapter = require('./Chapter')
const Assessment = require('./Assessment')
const Mark = require('./Mark')
const BehaviourLog = require('./BehaviourLog')
const BehaviourMetric = require('./BehaviourMetric')
const Notification = require('./Notification')
const ActivityLog = require('./ActivityLog')
const SchoolSettings = require('./SchoolSettings')
const Notice = require('./Notice')
const AssessmentType = require('./AssessmentType')
const TeacherPerformanceLog = require('./TeacherPerformanceLog')
const TeacherNormAcceptance = require('./TeacherNormAcceptance')
const OtpVerification = require('./OtpVerification')
const UserNoticeRead = require('./UserNoticeRead')
const DeviceToken = require('./DeviceToken')
const VerificationToken = require('./VerificationToken')
const LeaveApplication = require('./LeaveApplication')

// Phase 1 Fee Models
const AcademicYear = require('./AcademicYear')
const FinancialSettings = require('./FinancialSettings')
const FeeHead = require('./FeeHead')
const FeeStructure = require('./FeeStructure')
const FeeStructureItem = require('./FeeStructureItem')
const LateFeeRule = require('./LateFeeRule')
const StudentFinancialAccount = require('./StudentFinancialAccount')
const FeeAssignment = require('./FeeAssignment')
const StudentInstallmentSchedule = require('./StudentInstallmentSchedule')
const StudentFeeAssignmentHistory = require('./StudentFeeAssignmentHistory')
const ReceiptSequence = require('./ReceiptSequence')
const FeeBackgroundJob = require('./FeeBackgroundJob')

// Phase 2A Fee Models
const StudentFeeLedger = require('./StudentFeeLedger')
const FeePayment = require('./FeePayment')
const FeePaymentAllocation = require('./FeePaymentAllocation')
const FeeConcession = require('./FeeConcession')

// Phase 2B Fee Models
const Receipt = require('./Receipt')
const ReceiptTemplate = require('./ReceiptTemplate')
const ReceiptPrintHistory = require('./ReceiptPrintHistory')


// School associations
School.belongsTo(User, { as: 'principal', foreignKey: 'principalId' })
User.hasMany(School, { foreignKey: 'principalId' })
User.belongsTo(School, { foreignKey: 'schoolId', required: false })

// TeacherNormAcceptance associations
User.hasMany(TeacherNormAcceptance, { foreignKey: 'teacherId', as: 'normAcceptances' })
TeacherNormAcceptance.belongsTo(User, { foreignKey: 'teacherId', as: 'teacher' })
TeacherNormAcceptance.belongsTo(School, { foreignKey: 'schoolId' })

School.hasMany(Student, { foreignKey: 'schoolId', onDelete: 'CASCADE' })
Student.belongsTo(School, { foreignKey: 'schoolId' })

School.hasMany(Teacher, { foreignKey: 'schoolId', onDelete: 'CASCADE' })
Teacher.belongsTo(School, { foreignKey: 'schoolId' })
Teacher.belongsTo(User, { foreignKey: 'userId', as: 'user' })
User.hasOne(Teacher, { foreignKey: 'userId', as: 'teacherProfile' })

// LeaveApplication associations
School.hasMany(LeaveApplication, { foreignKey: 'schoolId', onDelete: 'CASCADE' })
LeaveApplication.belongsTo(School, { foreignKey: 'schoolId' })
Teacher.hasMany(LeaveApplication, { foreignKey: 'teacherId', onDelete: 'CASCADE' })
LeaveApplication.belongsTo(Teacher, { foreignKey: 'teacherId', as: 'teacher' })

//Guardian <-> user Mapping
Guardian.belongsTo(User, {
  foreignKey: 'userId',
  as: 'user'
})

User.hasOne(Guardian, {
  foreignKey: 'userId',
  as: 'guardianProfile'
})

//Student ↔ Guardian Many-To-Many
Student.belongsToMany(Guardian, {
  through: StudentGuardian,
  foreignKey: 'studentId',
  otherKey: 'guardianId',
  as: 'guardians'
})

Guardian.belongsToMany(Student, {
  through: StudentGuardian,
  foreignKey: 'guardianId',
  otherKey: 'studentId',
  as: 'students'
})

// student - student guardian direct links
Student.hasMany(StudentGuardian, {
  foreignKey: 'studentId',
  as: 'guardianLinks'
})

StudentGuardian.belongsTo(Student, {
  foreignKey: 'studentId'
})

Guardian.hasMany(StudentGuardian, {
  foreignKey: 'guardianId',
  as: 'studentLinks'
})

StudentGuardian.belongsTo(Guardian, {
  foreignKey: 'guardianId'
})

// TeacherPerformanceLog associations
User.hasMany(TeacherPerformanceLog, { foreignKey: 'teacherId', as: 'performanceLogs' })
TeacherPerformanceLog.belongsTo(User, { foreignKey: 'teacherId', as: 'teacher' })
TeacherPerformanceLog.belongsTo(School, { foreignKey: 'schoolId' })
TeacherPerformanceLog.belongsTo(User, { foreignKey: 'loggedBy', as: 'logger' })

School.hasMany(Class, { foreignKey: 'schoolId', onDelete: 'CASCADE' })
Class.belongsTo(School, { foreignKey: 'schoolId' })
Class.belongsTo(Teacher, { foreignKey: 'classTeacherId', as: 'classTeacher' })
Teacher.hasMany(Class, { foreignKey: 'classTeacherId', as: 'assignedClasses' })

Student.belongsTo(Class, { foreignKey: 'classId' })
Class.hasMany(Student, { foreignKey: 'classId' })

School.hasMany(Attendance, { foreignKey: 'schoolId' })
Class.hasMany(Attendance, { foreignKey: 'classId' })

School.hasMany(Fee, { foreignKey: 'schoolId' })
Student.hasMany(Fee, { foreignKey: 'studentId' })
Fee.belongsTo(Student, { foreignKey: 'studentId' })

// Curriculum
School.hasMany(Chapter, { foreignKey: 'schoolId', onDelete: 'CASCADE' })
Chapter.belongsTo(School, { foreignKey: 'schoolId' })

// Assessments
School.hasMany(Assessment, { foreignKey: 'schoolId', onDelete: 'CASCADE' })
Assessment.belongsTo(School, { foreignKey: 'schoolId' })
Chapter.hasMany(Assessment, { foreignKey: 'chapterId' })
Assessment.belongsTo(Chapter, { foreignKey: 'chapterId' })
Assessment.hasMany(Mark, { foreignKey: 'assessmentId', onDelete: 'CASCADE' })
Mark.belongsTo(Assessment, { foreignKey: 'assessmentId' })
Student.hasMany(Mark, { foreignKey: 'studentId' })
Mark.belongsTo(Student, { foreignKey: 'studentId' })

// Behaviour
Student.hasMany(BehaviourLog, { foreignKey: 'studentId', onDelete: 'CASCADE' })
BehaviourLog.belongsTo(Student, { foreignKey: 'studentId' })
School.hasMany(BehaviourLog, { foreignKey: 'schoolId' })
School.hasMany(BehaviourMetric, { foreignKey: 'schoolId' })
BehaviourMetric.belongsTo(School, { foreignKey: 'schoolId' })
BehaviourLog.belongsTo(BehaviourMetric, { foreignKey: 'behaviourMetricId', as: 'metric' })
BehaviourMetric.hasMany(BehaviourLog, { foreignKey: 'behaviourMetricId' })

// Notifications
User.hasMany(Notification, { foreignKey: 'userId', onDelete: 'CASCADE' })
Notification.belongsTo(User, { foreignKey: 'userId' })

// DeviceTokens
User.hasMany(DeviceToken, { foreignKey: 'userId', onDelete: 'CASCADE' })
DeviceToken.belongsTo(User, { foreignKey: 'userId' })

// VerificationTokens
User.hasMany(VerificationToken, { foreignKey: 'userId', onDelete: 'CASCADE' })
VerificationToken.belongsTo(User, { foreignKey: 'userId' })

// SchoolSettings associations
School.hasOne(SchoolSettings, { foreignKey: 'schoolId', as: 'settings', onDelete: 'CASCADE' })
SchoolSettings.belongsTo(School, { foreignKey: 'schoolId' })

// Notice associations
School.hasMany(Notice, { foreignKey: 'schoolId', onDelete: 'CASCADE' })
Notice.belongsTo(School, { foreignKey: 'schoolId' })
Notice.belongsTo(User, { foreignKey: 'createdBy', as: 'author' })

// UserNoticeRead associations
User.hasMany(UserNoticeRead, { foreignKey: 'userId', onDelete: 'CASCADE' })
UserNoticeRead.belongsTo(User, { foreignKey: 'userId' })
Notice.hasMany(UserNoticeRead, { foreignKey: 'noticeId', onDelete: 'CASCADE' })
UserNoticeRead.belongsTo(Notice, { foreignKey: 'noticeId' })


// ==========================================
// Phase 1 Fee Associations
// ==========================================

// AcademicYear
School.hasMany(AcademicYear, { foreignKey: 'schoolId', onDelete: 'CASCADE' })
AcademicYear.belongsTo(School, { foreignKey: 'schoolId' })

// FinancialSettings
School.hasOne(FinancialSettings, { foreignKey: 'schoolId', as: 'financialSettings', onDelete: 'CASCADE' })
FinancialSettings.belongsTo(School, { foreignKey: 'schoolId' })

// FeeHead
School.hasMany(FeeHead, { foreignKey: 'schoolId', onDelete: 'CASCADE' })
FeeHead.belongsTo(School, { foreignKey: 'schoolId' })

// FeeStructure
School.hasMany(FeeStructure, { foreignKey: 'schoolId', onDelete: 'CASCADE' })
FeeStructure.belongsTo(School, { foreignKey: 'schoolId' })
AcademicYear.hasMany(FeeStructure, { foreignKey: 'academicYearId', onDelete: 'RESTRICT' })
FeeStructure.belongsTo(AcademicYear, { foreignKey: 'academicYearId' })

// FeeStructureItem
FeeStructure.hasMany(FeeStructureItem, { foreignKey: 'feeStructureId', as: 'items', onDelete: 'CASCADE' })
FeeStructureItem.belongsTo(FeeStructure, { foreignKey: 'feeStructureId' })
FeeHead.hasMany(FeeStructureItem, { foreignKey: 'feeHeadId', onDelete: 'RESTRICT' })
FeeStructureItem.belongsTo(FeeHead, { foreignKey: 'feeHeadId', as: 'feeHead' })

// LateFeeRule
School.hasMany(LateFeeRule, { foreignKey: 'schoolId', onDelete: 'CASCADE' })
LateFeeRule.belongsTo(School, { foreignKey: 'schoolId' })
FeeStructure.hasOne(LateFeeRule, { foreignKey: 'feeStructureId', as: 'lateFeeRule', onDelete: 'CASCADE' })
LateFeeRule.belongsTo(FeeStructure, { foreignKey: 'feeStructureId' })

// StudentFinancialAccount
Student.hasOne(StudentFinancialAccount, { foreignKey: 'studentId', as: 'financialAccount', onDelete: 'RESTRICT' })
StudentFinancialAccount.belongsTo(Student, { foreignKey: 'studentId' })
School.hasMany(StudentFinancialAccount, { foreignKey: 'schoolId', onDelete: 'RESTRICT' })
StudentFinancialAccount.belongsTo(School, { foreignKey: 'schoolId' })

// FeeAssignment
School.hasMany(FeeAssignment, { foreignKey: 'schoolId', onDelete: 'RESTRICT' })
FeeAssignment.belongsTo(School, { foreignKey: 'schoolId' })
AcademicYear.hasMany(FeeAssignment, { foreignKey: 'academicYearId', onDelete: 'RESTRICT' })
FeeAssignment.belongsTo(AcademicYear, { foreignKey: 'academicYearId', as: 'academicYear' })
FeeStructure.hasMany(FeeAssignment, { foreignKey: 'feeStructureId', onDelete: 'RESTRICT' })
FeeAssignment.belongsTo(FeeStructure, { foreignKey: 'feeStructureId', as: 'feeStructure' })
Class.hasMany(FeeAssignment, { foreignKey: 'classId', onDelete: 'RESTRICT' })
FeeAssignment.belongsTo(Class, { foreignKey: 'classId', as: 'class' })
StudentFinancialAccount.hasMany(FeeAssignment, { foreignKey: 'studentFinancialAccountId', onDelete: 'RESTRICT' })
FeeAssignment.belongsTo(StudentFinancialAccount, { foreignKey: 'studentFinancialAccountId', as: 'studentFinancialAccount' })

// StudentInstallmentSchedule
StudentFinancialAccount.hasMany(StudentInstallmentSchedule, { foreignKey: 'studentFinancialAccountId', as: 'installments', onDelete: 'RESTRICT' })
StudentInstallmentSchedule.belongsTo(StudentFinancialAccount, { foreignKey: 'studentFinancialAccountId' })
AcademicYear.hasMany(StudentInstallmentSchedule, { foreignKey: 'academicYearId', onDelete: 'RESTRICT' })
StudentInstallmentSchedule.belongsTo(AcademicYear, { foreignKey: 'academicYearId' })
FeeAssignment.hasMany(StudentInstallmentSchedule, { foreignKey: 'feeAssignmentId', onDelete: 'RESTRICT' })
StudentInstallmentSchedule.belongsTo(FeeAssignment, { foreignKey: 'feeAssignmentId', as: 'feeAssignment' })

// StudentFeeAssignmentHistory
StudentFinancialAccount.hasMany(StudentFeeAssignmentHistory, { foreignKey: 'studentFinancialAccountId', as: 'assignmentHistories', onDelete: 'RESTRICT' })
StudentFeeAssignmentHistory.belongsTo(StudentFinancialAccount, { foreignKey: 'studentFinancialAccountId' })
AcademicYear.hasMany(StudentFeeAssignmentHistory, { foreignKey: 'academicYearId', onDelete: 'RESTRICT' })
StudentFeeAssignmentHistory.belongsTo(AcademicYear, { foreignKey: 'academicYearId' })
FeeAssignment.hasMany(StudentFeeAssignmentHistory, { foreignKey: 'oldFeeAssignmentId', onDelete: 'SET NULL' })
StudentFeeAssignmentHistory.belongsTo(FeeAssignment, { foreignKey: 'oldFeeAssignmentId', as: 'oldAssignment' })
FeeAssignment.hasMany(StudentFeeAssignmentHistory, { foreignKey: 'newFeeAssignmentId', onDelete: 'SET NULL' })
StudentFeeAssignmentHistory.belongsTo(FeeAssignment, { foreignKey: 'newFeeAssignmentId', as: 'newAssignment' })
StudentFeeAssignmentHistory.belongsTo(User, { foreignKey: 'createdBy', as: 'creator' })

// ReceiptSequence
School.hasMany(ReceiptSequence, { foreignKey: 'schoolId', onDelete: 'CASCADE' })
ReceiptSequence.belongsTo(School, { foreignKey: 'schoolId' })

// FeeBackgroundJob
School.hasMany(FeeBackgroundJob, { foreignKey: 'schoolId', onDelete: 'CASCADE' })
FeeBackgroundJob.belongsTo(School, { foreignKey: 'schoolId' })
FeeAssignment.hasMany(FeeBackgroundJob, { foreignKey: 'assignmentId', onDelete: 'CASCADE' })
FeeBackgroundJob.belongsTo(FeeAssignment, { foreignKey: 'assignmentId', as: 'assignment' })

// StudentFeeLedger
StudentFinancialAccount.hasMany(StudentFeeLedger, { foreignKey: 'studentFinancialAccountId', as: 'ledgers', onDelete: 'RESTRICT' })
StudentFeeLedger.belongsTo(StudentFinancialAccount, { foreignKey: 'studentFinancialAccountId', as: 'financialAccount' })
AcademicYear.hasMany(StudentFeeLedger, { foreignKey: 'academicYearId', onDelete: 'RESTRICT' })
StudentFeeLedger.belongsTo(AcademicYear, { foreignKey: 'academicYearId', as: 'academicYear' })

// FeePayment
StudentFinancialAccount.hasMany(FeePayment, { foreignKey: 'studentFinancialAccountId', as: 'payments', onDelete: 'RESTRICT' })
FeePayment.belongsTo(StudentFinancialAccount, { foreignKey: 'studentFinancialAccountId', as: 'financialAccount' })
AcademicYear.hasMany(FeePayment, { foreignKey: 'academicYearId', onDelete: 'RESTRICT' })
FeePayment.belongsTo(AcademicYear, { foreignKey: 'academicYearId', as: 'academicYear' })

// FeePaymentAllocation
FeePayment.hasMany(FeePaymentAllocation, { foreignKey: 'paymentId', as: 'allocations', onDelete: 'CASCADE' })
FeePaymentAllocation.belongsTo(FeePayment, { foreignKey: 'paymentId', as: 'payment' })
StudentInstallmentSchedule.hasMany(FeePaymentAllocation, { foreignKey: 'installmentScheduleId', as: 'allocations', onDelete: 'RESTRICT' })
FeePaymentAllocation.belongsTo(StudentInstallmentSchedule, { foreignKey: 'installmentScheduleId', as: 'installmentSchedule' })

// FeeConcession
StudentFinancialAccount.hasMany(FeeConcession, { foreignKey: 'studentFinancialAccountId', as: 'concessions', onDelete: 'RESTRICT' })
FeeConcession.belongsTo(StudentFinancialAccount, { foreignKey: 'studentFinancialAccountId', as: 'financialAccount' })
AcademicYear.hasMany(FeeConcession, { foreignKey: 'academicYearId', onDelete: 'RESTRICT' })
FeeConcession.belongsTo(AcademicYear, { foreignKey: 'academicYearId', as: 'academicYear' })

// Phase 2B Fee Associations
School.hasMany(Receipt, { foreignKey: 'schoolId', onDelete: 'RESTRICT' })
Receipt.belongsTo(School, { foreignKey: 'schoolId' })
AcademicYear.hasMany(Receipt, { foreignKey: 'academicYearId', onDelete: 'RESTRICT' })
Receipt.belongsTo(AcademicYear, { foreignKey: 'academicYearId' })
FeePayment.hasOne(Receipt, { foreignKey: 'paymentId', onDelete: 'RESTRICT' })
Receipt.belongsTo(FeePayment, { foreignKey: 'paymentId', as: 'payment' })
Receipt.belongsTo(Receipt, { foreignKey: 'originalReceiptId', as: 'originalReceipt' })
Receipt.hasOne(Receipt, { foreignKey: 'replacementReceiptId', as: 'replacementReceipt' })
School.hasOne(ReceiptTemplate, { foreignKey: 'schoolId', onDelete: 'CASCADE' })
ReceiptTemplate.belongsTo(School, { foreignKey: 'schoolId' })
Receipt.hasMany(ReceiptPrintHistory, { foreignKey: 'receiptId', as: 'printHistory', onDelete: 'CASCADE' })
ReceiptPrintHistory.belongsTo(Receipt, { foreignKey: 'receiptId' })
ReceiptPrintHistory.belongsTo(User, { foreignKey: 'printedBy' })
User.hasMany(ReceiptPrintHistory, { foreignKey: 'printedBy' })

module.exports = {
  User, School, Student, Guardian, StudentGuardian, Teacher, Class,
  Attendance, Fee, Chapter, Assessment, Mark,
  BehaviourLog, BehaviourMetric, Notification, ActivityLog,
  SchoolSettings, Notice, AssessmentType, TeacherPerformanceLog, TeacherNormAcceptance,
  OtpVerification, UserNoticeRead, DeviceToken, VerificationToken, LeaveApplication,
  
  // Phase 1 Fee Models
  AcademicYear, FinancialSettings, FeeHead, FeeStructure, FeeStructureItem, LateFeeRule,
  StudentFinancialAccount, FeeAssignment, StudentInstallmentSchedule, StudentFeeAssignmentHistory,
  ReceiptSequence, FeeBackgroundJob,

  // Phase 2A Fee Models
  StudentFeeLedger, FeePayment, FeePaymentAllocation, FeeConcession,

  // Phase 2B Fee Models
  Receipt, ReceiptTemplate, ReceiptPrintHistory
}
