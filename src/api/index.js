import api from './client'

export const auth = {
  login: (email, password) => api.post('/auth/login', { email, password }),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me'),
  changePassword: (data) => api.put('/auth/change-password', data),
  acceptNorms: () => api.post('/auth/accept-norms'),
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }),
  resetPassword: (email, code, password) => api.post('/auth/reset-password', { email, code, password }),
}

export const schools = {
  list: (params) => api.get('/schools', { params }),
  get: (id) => api.get(`/schools/${id}`),
  create: (data) => api.post('/schools', data),
  update: (id, data) => api.put(`/schools/${id}`, data),
  remove: (id) => api.delete(`/schools/${id}`),
  stats: () => api.get('/schools/stats'),
}

export const students = {
  list: (params) => api.get('/students', { params }),
  get: (id) => api.get(`/students/${id}`),
  create: (data) => api.post('/students', data),
  bulkCreate: (data) => api.post('/students/bulk', data),
  update: (id, data) => api.put(`/students/${id}`, data),
  remove: (id) => api.delete(`/students/${id}`),
  underperformers: (params) => api.get('/students/underperformers', { params }),
  metrics: (id) => api.get(`/students/${id}/metrics`),
  acknowledge: (id) => api.patch(`/students/${id}/acknowledge`),
  restore: (id) => api.patch(`/students/${id}/restore`),
}

export const teachers = {
  list: (params) => api.get('/teachers', { params }),
  get: (id) => api.get(`/teachers/${id}`),
  create: (data) => api.post('/teachers', data),
  update: (id, data) => api.put(`/teachers/${id}`, data),
  remove: (id) => api.delete(`/teachers/${id}`),
  // mobile app teacher-scoped endpoints
  myClasses: () => api.get('/teachers/me/classes'),
  myStudents: (classId) => api.get(`/teachers/me/students`, { params: { classId } }),
  myAttendance: (params) => api.get('/teachers/me/attendance', { params }),
  markAttendance: (data) => api.post('/teachers/me/attendance', data),
  myAssessments: (params) => api.get('/teachers/me/assessments', { params }),
  myChapters: (params) => api.get('/teachers/me/chapters', { params }),
  enterMark: (assessmentId, studentId, data) => api.patch(`/teachers/me/assessments/${assessmentId}/marks/${studentId}`, data),
  myNotifications: () => api.get('/teachers/me/notifications'),
}

export const classes = {
  list: (params) => api.get('/classes', { params }),
  create: (data) => api.post('/classes', data),
  update: (id, data) => api.put(`/classes/${id}`, data),
  academicReport: (id) => api.get(`/classes/${id}/academic-report`),
}

export const attendance = {
  list: (params) => api.get('/attendance', { params }),
  mark: (data) => api.post('/attendance', data),
  daily: (date, params) => api.get(`/attendance/daily/${date}`, { params }),
}

export const fees = {
  list: (params) => api.get('/fees', { params }),
  create: (data) => api.post('/fees', data),
  collect: (id, data) => api.put(`/fees/${id}/collect`, data),
  summary: (params) => api.get('/fees/summary', { params }),

  getAcademicYears: () => api.get('/fees/academic-years'),
  createAcademicYear: (data) => api.post('/fees/academic-years', data),
  updateAcademicYear: (id, data) => api.put(`/fees/academic-years/${id}`, data),
  activateAcademicYear: (id) => api.patch(`/fees/academic-years/${id}/activate`),
  archiveAcademicYear: (id) => api.patch(`/fees/academic-years/${id}/archive`),

  getSettings: () => api.get('/fees/settings'),
  updateSettings: (data) => api.put('/fees/settings', data),

  getHeads: () => api.get('/fees/heads'),
  createHead: (data) => api.post('/fees/heads', data),
  updateHead: (id, data) => api.put(`/fees/heads/${id}`, data),
  deleteHead: (id) => api.delete(`/fees/heads/${id}`),

  getStructures: () => api.get('/fees/structures'),
  createStructure: (data) => api.post('/fees/structures', data),
  duplicateStructure: (id) => api.post(`/fees/structures/${id}/duplicate`),
  updateStructure: (id, data) => api.put(`/fees/structures/${id}`, data),
  archiveStructure: (id) => api.patch(`/fees/structures/${id}/archive`),

  getClassAssignment: (classId) => api.get(`/fees/classes/${classId}/assignment`),
  getStudentStructure: (studentId) => api.get(`/fees/students/${studentId}/structure`),
  createAssignment: (data) => api.post('/fees/assignments', data),
  closeAssignment: (id) => api.patch(`/fees/assignments/${id}/close`),

  getDashboardMetrics: () => api.get('/fees/dashboard-metrics'),
  getFinanceDashboard: () => api.get('/fees/finance-dashboard'),
  getLedger: (studentId) => api.get(`/fees/students/${studentId}/ledger`),
  collectPayment: (data) => api.post('/fees/payments', data),
  previewPayment: (data) => api.post('/fees/payments/preview', data),
  getPayments: (params) => api.get('/fees/payments', { params }),
  getPaymentDetails: (id) => api.get(`/fees/payments/${id}`),
  createConcession: (data) => api.post('/fees/concessions', data),
  getConcessions: (params) => api.get('/fees/concessions', { params }),
  updateConcession: (id, data) => api.put(`/fees/concessions/${id}`, data),

  getReceipts: (params) => api.get('/fees/receipts', { params }),
  getReceiptDetails: (id) => api.get(`/fees/receipts/${id}`),
  downloadReceiptPdf: (id) => api.get(`/fees/receipts/${id}/download`, { responseType: 'blob' }),
  reprintReceipt: (id) => api.get(`/fees/receipts/${id}/reprint`, { responseType: 'blob' }),
  voidReceipt: (id, data) => api.patch(`/fees/receipts/${id}/void`, data),
  generateReceiptForPayment: (paymentId) => api.post(`/fees/payments/${paymentId}/receipt`),

  getReceiptTemplate: () => api.get('/fees/receipt-template'),
  updateReceiptTemplate: (data) => api.put('/fees/receipt-template', data),
}

export const users = {
  list: (params) => api.get('/users', { params }),
  create: (data) => api.post('/users', data),
  update: (id, data) => api.put(`/users/${id}`, data),
  remove: (id) => api.delete(`/users/${id}`),
  archivePreview: (id) => api.get(`/users/${id}/archive-preview`),
  archive: (id) => api.patch(`/users/${id}/archive`),
  restore: (id) => api.patch(`/users/${id}/restore`),
}

export const dashboard = {
  superAdmin: () => api.get('/dashboard/superadmin'),
  principal: (params) => api.get('/dashboard/principal', { params }),
}

export const chapters = {
  list: (params) => api.get('/chapters', { params }),
  create: (data) => api.post('/chapters', data),
  update: (id, data) => api.patch(`/chapters/${id}`, data),
  remove: (id) => api.delete(`/chapters/${id}`),
}

export const assessments = {
  list: (params) => api.get('/assessments', { params }),
  create: (data) => api.post('/assessments', data),
  getMarks: (id) => api.get(`/assessments/${id}/marks`),
  upsertMark: (id, studentId, data) => api.patch(`/assessments/${id}/marks/${studentId}`, data),
  submit: (id) => api.post(`/assessments/${id}/submit`),
  publish: (data) => api.post('/assessments/publish', data),
  types: {
    list: () => api.get('/assessments/types'),
    create: (data) => api.post('/assessments/types', data),
    update: (id, data) => api.put(`/assessments/types/${id}`, data),
    remove: (id) => api.delete(`/assessments/types/${id}`),
  }
}

export const behaviour = {
  presets: () => api.get('/behaviour/presets'),
  logs: (params) => api.get('/behaviour/logs', { params }),
  create: (data) => api.post('/behaviour/logs', data),
}

export const behaviourMetrics = {
  list: (params) => api.get('/behaviour-metrics', { params }),
  create: (data) => api.post('/behaviour-metrics', data),
  remove: (id) => api.delete(`/behaviour-metrics/${id}`),
}

export const notifications = {
  list: (params) => api.get('/notifications', { params }),
  markRead: (id) => api.patch(`/notifications/${id}/read`),
  markAllRead: () => api.patch('/notifications/read-all'),
}

export const notices = {
  list: (params) => api.get('/notices', { params }),
  create: (data) => api.post('/notices', data),
  remove: (id) => api.delete(`/notices/${id}`),
}

export const settings = {
  get: (params) => api.get('/settings', { params }),
  update: (data, config) => api.put('/settings', data, config),
}

export const teacherPerformance = {
  list: () => api.get('/teacher-performance'),
  get: (id) => api.get(`/teacher-performance/${id}`),
  create: (data) => api.post('/teacher-performance', data),
  update: (id, data) => api.put(`/teacher-performance/${id}`, data),
  remove: (id) => api.delete(`/teacher-performance/${id}`),
  me: () => api.get('/teacher-performance/me/summary'),
}

export const reports = {
  student: (studentId, term) => api.get(`/reports/student/${studentId}`, { params: { term } }),
  class: (classId, term) => api.get(`/reports/class/${classId}`, { params: { term } }),
}

export const activityLogs = {
  list: () => api.get('/activity-logs'),
}

export const leaveApplications = {
  getAll: (params) => api.get('/leave-applications', { params }),
  updateStatus: (id, status, adminComments) => api.patch(`/leave-applications/${id}/status`, { status, adminComments })
}


