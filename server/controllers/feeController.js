const { Op } = require('sequelize')
const { sequelize } = require('../config/db')
const {
  Fee,
  Student,
  AcademicYear,
  FinancialSettings,
  FeeHead,
  FeeStructure,
  FeeStructureItem,
  LateFeeRule,
  StudentFinancialAccount,
  FeeAssignment,
  StudentInstallmentSchedule,
  StudentFeeAssignmentHistory,
  Class,
  User,
  StudentFeeLedger,
  FeePayment,
  FeePaymentAllocation,
  FeeConcession,
  School,
  Receipt,
  ReceiptTemplate,
  ReceiptPrintHistory
} = require('../models')
const { logActivity } = require('../services/activityService')
const feeBackgroundService = require('../services/feeBackgroundService')
const feeAllocationService = require('../services/feeAllocationService')
const feeLedgerService = require('../services/feeLedgerService')
const receiptService = require('../services/receiptService')
const receiptPdfService = require('../services/receiptPdfService')
const path = require('path')
const fs = require('fs')

// Helper for tenant isolation
const schoolWhere = (req) => {
  if (req.user.role === 'superadmin') return {}
  return { schoolId: req.user.schoolId }
}

const standardMeta = (req, override = {}) => {
  const schoolId = req.user?.role === 'superadmin' 
    ? (req.query?.schoolId || req.body?.schoolId || override.schoolId || null) 
    : (req.user?.schoolId || null)
  return {
    schoolId: schoolId ? parseInt(schoolId) : null,
    academicYearId: null,
    structureId: null,
    assignmentId: null,
    studentFinancialAccountId: null,
    performedBy: req.user?.id || null,
    beforeState: null,
    afterState: null,
    reason: req.body?.reason || req.body?.remarks || null,
    timestamp: new Date(),
    ...override
  }
}

const validateStructureBuilder = (items, installmentSchedule) => {
  if (items) {
    const headIds = new Set()
    for (const item of items) {
      if (parseFloat(item.amount) < 0) {
        throw new Error('Amounts cannot be negative.')
      }
      if (headIds.has(item.feeHeadId)) {
        throw new Error('A Fee Head cannot appear twice in the structure.')
      }
      headIds.add(item.feeHeadId)
    }
  }

  if (installmentSchedule) {
    const sequences = new Set()
    const names = new Set()
    const dueDates = new Set()
    let totalPercent = 0

    for (const inst of installmentSchedule) {
      if (parseFloat(inst.percentage) < 0) {
        throw new Error('Installment percentages cannot be negative.')
      }
      if (sequences.has(inst.sequence)) {
        throw new Error('Duplicate installment sequence numbers are not allowed.')
      }
      sequences.add(inst.sequence)

      const trimmedName = String(inst.name).trim().toLowerCase()
      if (names.has(trimmedName)) {
        throw new Error('Duplicate installment names are not allowed.')
      }
      names.add(trimmedName)

      if (dueDates.has(inst.dueDate)) {
        throw new Error('Duplicate installment due dates are not allowed.')
      }
      dueDates.add(inst.dueDate)

      totalPercent += parseFloat(inst.percentage || 0)
    }

    if (Math.abs(totalPercent - 100) > 0.001) {
      throw new Error(`Installment percentages must sum to exactly 100% (Current sum: ${totalPercent}%).`)
    }
  }
}

// =========================================================================
// RETAINED EXISTING APP ENDPOINTS (Do not break existing functionality)
// =========================================================================

exports.getFees = async (req, res) => {
  const { status, studentId, page = 1, limit = 20 } = req.query
  const where = {}
  if (req.user.role !== 'superadmin') where.schoolId = req.user.schoolId
  if (status) where.status = status
  if (studentId) where.studentId = studentId

  const offset = (page - 1) * limit
  const { rows, count } = await Fee.findAndCountAll({
    where, offset, limit: Number(limit),
    order: [['dueDate','ASC']],
    include: [{ model: Student, attributes: ['id','name','section','rollNo'], required: false }],
  })
  res.json({ success: true, data: rows, total: count })
}

exports.createFee = async (req, res) => {
  const fee = await Fee.create(req.body)
  try {
    const { notifyFeeReminder } = require('../services/parentNotificationService')
    await notifyFeeReminder({
      studentId: fee.studentId,
      feeId: fee.id,
      term: fee.term,
      amount: fee.totalAmount
    })
  } catch (err) {
    console.error('Failed to trigger parent fee reminder notification:', err)
  }
  res.status(201).json({ success: true, data: fee })
}

exports.updateFee = async (req, res, next) => {
  try {
    const fee = await Fee.findByPk(req.params.id)
    if (!fee) return res.status(404).json({ success: false, message: 'Fee not found' })

    const oldStatus = fee.status
    await fee.update(req.body)
    const newStatus = fee.status

    if (oldStatus !== 'overdue' && newStatus === 'overdue') {
      try {
        const { notifyFeeOverdue } = require('../services/parentNotificationService')
        await notifyFeeOverdue({
          studentId: fee.studentId,
          feeId: fee.id,
          term: fee.term,
          amount: fee.totalAmount
        })
      } catch (err) {
        console.error('Failed to trigger parent overdue fee notification:', err)
      }
    }

    res.json({ success: true, data: fee })
  } catch (err) {
    next(err)
  }
}

// =========================================================================
// PHASE 1 NEW ADMIN ENDPOINTS
// =========================================================================

// --- Academic Years ---

exports.getAcademicYears = async (req, res, next) => {
  try {
    const years = await AcademicYear.findAll({
      where: schoolWhere(req),
      order: [['startDate', 'DESC']]
    })
    res.json({ success: true, data: years })
  } catch (err) {
    next(err)
  }
}

exports.createAcademicYear = async (req, res, next) => {
  const t = await sequelize.transaction()
  try {
    const schoolId = req.user.role === 'superadmin' ? req.body.schoolId : req.user.schoolId
    if (!schoolId) {
      await t.rollback()
      return res.status(400).json({ success: false, message: 'schoolId is required' })
    }

    // Validate no duplicate active years
    if (req.body.status === 'ACTIVE') {
      const activeYear = await AcademicYear.findOne({
        where: { schoolId, status: 'ACTIVE' },
        transaction: t
      })
      if (activeYear) {
        await t.rollback()
        return res.status(400).json({ success: false, message: 'An active academic year already exists' })
      }
    }

    const year = await AcademicYear.create({
      ...req.body,
      schoolId,
      createdBy: req.user.id
    }, { transaction: t })

    await logActivity(req, 'academic_year_create', `Created academic year ${year.name}`, standardMeta(req, { academicYearId: year.id, afterState: year.toJSON() }), { transaction: t })
    await t.commit()
    res.status(201).json({ success: true, data: year })
  } catch (err) {
    await t.rollback()
    next(err)
  }
}

exports.updateAcademicYear = async (req, res, next) => {
  const t = await sequelize.transaction()
  try {
    const year = await AcademicYear.findOne({
      where: { id: req.params.id, ...schoolWhere(req) },
      transaction: t
    })
    if (!year) {
      await t.rollback()
      return res.status(404).json({ success: false, message: 'Academic year not found' })
    }

    // Validation: cannot transition status arbitrarily
    if (req.body.status === 'ACTIVE' && year.status !== 'ACTIVE') {
      const activeYear = await AcademicYear.findOne({
        where: { schoolId: year.schoolId, status: 'ACTIVE', id: { [Op.ne]: year.id } },
        transaction: t
      })
      if (activeYear) {
        await t.rollback()
        return res.status(400).json({ success: false, message: 'An active academic year already exists. Deactivate it first.' })
      }
    }

    if (year.status === 'ACTIVE' && req.body.status === 'ARCHIVED') {
      await t.rollback()
      return res.status(400).json({ success: false, message: 'Cannot archive an active academic year' })
    }

    await year.update({ ...req.body, updatedBy: req.user.id }, { transaction: t })
    await logActivity(req, 'academic_year_update', `Updated academic year ${year.name}`, standardMeta(req, { academicYearId: year.id, beforeState: year._previousDataValues, afterState: year.toJSON() }), { transaction: t })
    await t.commit()
    res.json({ success: true, data: year })
  } catch (err) {
    await t.rollback()
    next(err)
  }
}

exports.activateAcademicYear = async (req, res, next) => {
  const t = await sequelize.transaction()
  try {
    const year = await AcademicYear.findOne({
      where: { id: req.params.id, ...schoolWhere(req) },
      transaction: t
    })
    if (!year) {
      await t.rollback()
      return res.status(404).json({ success: false, message: 'Academic year not found' })
    }

    if (year.status === 'ARCHIVED') {
      await t.rollback()
      return res.status(400).json({ success: false, message: 'Cannot activate an archived academic year' })
    }

    // Deactivate previous active years
    await AcademicYear.update(
      { status: 'CLOSED', updatedBy: req.user.id },
      { where: { schoolId: year.schoolId, status: 'ACTIVE' }, transaction: t }
    )

    await year.update({ status: 'ACTIVE', updatedBy: req.user.id }, { transaction: t })
    await logActivity(req, 'academic_year_activate', `Activated academic year ${year.name}`, standardMeta(req, { academicYearId: year.id, beforeState: { status: year._previousDataValues.status }, afterState: { status: 'ACTIVE' } }), { transaction: t })
    await t.commit()
    res.json({ success: true, message: `Academic year ${year.name} activated successfully` })
  } catch (err) {
    await t.rollback()
    next(err)
  }
}

exports.archiveAcademicYear = async (req, res, next) => {
  const t = await sequelize.transaction()
  try {
    const year = await AcademicYear.findOne({
      where: { id: req.params.id, ...schoolWhere(req) },
      transaction: t
    })
    if (!year) {
      await t.rollback()
      return res.status(404).json({ success: false, message: 'Academic year not found' })
    }

    if (year.status === 'ACTIVE') {
      await t.rollback()
      return res.status(400).json({ success: false, message: 'Cannot archive an active academic year' })
    }

    await year.update({ status: 'ARCHIVED', updatedBy: req.user.id }, { transaction: t })
    await logActivity(req, 'academic_year_archive', `Archived academic year ${year.name}`, standardMeta(req, { academicYearId: year.id, beforeState: { status: year._previousDataValues.status }, afterState: { status: 'ARCHIVED' } }), { transaction: t })
    await t.commit()
    res.json({ success: true, message: `Academic year ${year.name} archived successfully` })
  } catch (err) {
    await t.rollback()
    next(err)
  }
}

// --- Financial Settings ---

exports.getFinancialSettings = async (req, res, next) => {
  try {
    const schoolId = req.user.role === 'superadmin' ? req.query.schoolId : req.user.schoolId
    if (!schoolId) return res.status(400).json({ success: false, message: 'schoolId is required' })

    let settings = await FinancialSettings.findOne({ where: { schoolId } })
    if (!settings) {
      // Create defaults
      settings = await FinancialSettings.create({
        schoolId,
        receiptPrefix: 'REC',
        receiptFormat: '[PREFIX]/[YEAR]/[SEQ]',
        currency: 'INR',
        timezone: 'Asia/Kolkata',
        taxEnabled: false,
        taxRate: 0.00,
        decimalPrecision: 2
      })
    }
    res.json({ success: true, data: settings })
  } catch (err) {
    next(err)
  }
}

exports.updateFinancialSettings = async (req, res, next) => {
  const t = await sequelize.transaction()
  try {
    const schoolId = req.user.role === 'superadmin' ? req.body.schoolId : req.user.schoolId
    if (!schoolId) {
      await t.rollback()
      return res.status(400).json({ success: false, message: 'schoolId is required' })
    }

    let settings = await FinancialSettings.findOne({ where: { schoolId }, transaction: t })
    if (!settings) {
      settings = await FinancialSettings.create({
        ...req.body,
        schoolId,
        createdBy: req.user.id
      }, { transaction: t })
    } else {
      await settings.update({
        ...req.body,
        updatedBy: req.user.id
      }, { transaction: t })
    }

    await logActivity(req, 'financial_settings_update', `Updated financial settings`, standardMeta(req, { beforeState: settings._previousDataValues, afterState: settings.toJSON() }), { transaction: t })
    await t.commit()
    res.json({ success: true, data: settings })
  } catch (err) {
    await t.rollback()
    next(err)
  }
}

// --- Fee Heads ---

exports.getFeeHeads = async (req, res, next) => {
  try {
    const heads = await FeeHead.findAll({
      where: { ...schoolWhere(req) },
      order: [['displayOrder', 'ASC'], ['name', 'ASC']]
    })
    res.json({ success: true, data: heads })
  } catch (err) {
    next(err)
  }
}

exports.createFeeHead = async (req, res, next) => {
  const t = await sequelize.transaction()
  try {
    const schoolId = req.user.role === 'superadmin' ? req.body.schoolId : req.user.schoolId
    if (!schoolId) {
      await t.rollback()
      return res.status(400).json({ success: false, message: 'schoolId is required' })
    }

    // Check duplicate name within this school
    const existing = await FeeHead.findOne({
      where: { schoolId, name: req.body.name, status: 'ACTIVE' },
      transaction: t
    })
    if (existing) {
      await t.rollback()
      return res.status(400).json({ success: false, message: 'Fee Head with this name already exists' })
    }

    const head = await FeeHead.create({
      ...req.body,
      schoolId,
      createdBy: req.user.id
    }, { transaction: t })

    await logActivity(req, 'fee_head_create', `Created Fee Head ${head.name}`, standardMeta(req, { afterState: head.toJSON() }), { transaction: t })
    await t.commit()
    res.status(201).json({ success: true, data: head })
  } catch (err) {
    await t.rollback()
    next(err)
  }
}

exports.updateFeeHead = async (req, res, next) => {
  const t = await sequelize.transaction()
  try {
    const head = await FeeHead.findOne({
      where: { id: req.params.id, ...schoolWhere(req) },
      transaction: t
    })
    if (!head) {
      await t.rollback()
      return res.status(404).json({ success: false, message: 'Fee Head not found' })
    }

    await head.update({
      ...req.body,
      updatedBy: req.user.id
    }, { transaction: t })

    await logActivity(req, 'fee_head_update', `Updated Fee Head ${head.name}`, standardMeta(req, { beforeState: head._previousDataValues, afterState: head.toJSON() }), { transaction: t })
    await t.commit()
    res.json({ success: true, data: head })
  } catch (err) {
    await t.rollback()
    next(err)
  }
}

exports.deleteFeeHead = async (req, res, next) => {
  const t = await sequelize.transaction()
  try {
    const head = await FeeHead.findOne({
      where: { id: req.params.id, ...schoolWhere(req) },
      transaction: t
    })
    if (!head) {
      await t.rollback()
      return res.status(404).json({ success: false, message: 'Fee Head not found' })
    }

    // Check if referenced in fee structure items or schedules
    const referencedInItem = await FeeStructureItem.findOne({
      where: { feeHeadId: head.id },
      transaction: t
    })
    const referencedInSchedule = await StudentInstallmentSchedule.findOne({
      where: { feeHeadName: head.name },
      transaction: t
    })

    if (referencedInItem || referencedInSchedule) {
      // Soft delete: set status to ARCHIVED
      await head.update({ status: 'ARCHIVED', updatedBy: req.user.id }, { transaction: t })
      await logActivity(req, 'fee_head_archive', `Archived Fee Head ${head.name}`, standardMeta(req, { beforeState: { status: head._previousDataValues.status }, afterState: { status: 'ARCHIVED' } }), { transaction: t })
    } else {
      // Hard delete
      await head.destroy({ transaction: t })
      await logActivity(req, 'fee_head_delete', `Physically deleted Fee Head ${head.name}`, standardMeta(req, { beforeState: head.toJSON() }), { transaction: t })
    }

    await t.commit()
    res.json({ success: true, message: 'Fee Head deleted/archived successfully' })
  } catch (err) {
    await t.rollback()
    next(err)
  }
}

// --- Fee Structures & Builder ---

exports.getFeeStructures = async (req, res, next) => {
  try {
    const structures = await FeeStructure.findAll({
      where: schoolWhere(req),
      include: [
        { model: AcademicYear },
        { model: FeeStructureItem, as: 'items', include: [{ model: FeeHead, as: 'feeHead' }] },
        { model: LateFeeRule, as: 'lateFeeRule' }
      ],
      order: [['createdAt', 'DESC']]
    })
    res.json({ success: true, data: structures })
  } catch (err) {
    next(err)
  }
}

exports.createFeeStructure = async (req, res, next) => {
  const t = await sequelize.transaction()
  try {
    const schoolId = req.user.role === 'superadmin' ? req.body.schoolId : req.user.schoolId
    if (!schoolId) {
      await t.rollback()
      return res.status(400).json({ success: false, message: 'schoolId is required' })
    }

    const { name, academicYearId, effectiveFrom, effectiveTo, items, lateFeeRule, installmentSchedule } = req.body

    // Perform validation rules on builder
    try {
      validateStructureBuilder(items, installmentSchedule)
    } catch (valErr) {
      await t.rollback()
      return res.status(400).json({ success: false, message: valErr.message })
    }

    const structure = await FeeStructure.create({
      schoolId,
      academicYearId,
      name,
      effectiveFrom,
      effectiveTo,
      installmentSchedule,
      status: 'DRAFT',
      createdBy: req.user.id
    }, { transaction: t })

    if (items && Array.isArray(items)) {
      const itemRecords = items.map(item => ({
        feeStructureId: structure.id,
        feeHeadId: item.feeHeadId,
        amount: item.amount,
        createdBy: req.user.id
      }))
      await FeeStructureItem.bulkCreate(itemRecords, { transaction: t })
    }

    if (lateFeeRule) {
      await LateFeeRule.create({
        ...lateFeeRule,
        schoolId,
        feeStructureId: structure.id,
        createdBy: req.user.id
      }, { transaction: t })
    }

    await logActivity(req, 'fee_structure_create', `Created Fee Structure ${structure.name}`, standardMeta(req, { academicYearId: structure.academicYearId, structureId: structure.id, afterState: structure.toJSON() }), { transaction: t })
    await t.commit()
    res.status(201).json({ success: true, data: structure })
  } catch (err) {
    await t.rollback()
    next(err)
  }
}

exports.updateFeeStructure = async (req, res, next) => {
  const t = await sequelize.transaction()
  try {
    const structure = await FeeStructure.findOne({
      where: { id: req.params.id, ...schoolWhere(req) },
      transaction: t
    })
    if (!structure) {
      await t.rollback()
      return res.status(404).json({ success: false, message: 'Fee Structure not found' })
    }

    const { name, effectiveFrom, effectiveTo, items, lateFeeRule, installmentSchedule, status } = req.body

    // Version lock check: Only DRAFT status can be modified.
    if (structure.status !== 'DRAFT') {
      await t.rollback()
      return res.status(400).json({ success: false, message: 'Only structures in DRAFT status can be modified. Please create a new version draft or duplicate this structure first.' })
    }

    // Perform validation rules on builder
    try {
      validateStructureBuilder(items, installmentSchedule)
    } catch (valErr) {
      await t.rollback()
      return res.status(400).json({ success: false, message: valErr.message })
    }

    // If DRAFT, update inline
    await structure.update({
      name: name || structure.name,
      effectiveFrom: effectiveFrom || structure.effectiveFrom,
      effectiveTo: effectiveTo || structure.effectiveTo,
      installmentSchedule: installmentSchedule || structure.installmentSchedule,
      status: status || structure.status,
      updatedBy: req.user.id
    }, { transaction: t })

    if (items) {
      await FeeStructureItem.destroy({ where: { feeStructureId: structure.id }, transaction: t })
      const itemRecords = items.map(item => ({
        feeStructureId: structure.id,
        feeHeadId: item.feeHeadId,
        amount: item.amount,
        createdBy: req.user.id
      }))
      await FeeStructureItem.bulkCreate(itemRecords, { transaction: t })
    }

    if (lateFeeRule) {
      await LateFeeRule.destroy({ where: { feeStructureId: structure.id }, transaction: t })
      await LateFeeRule.create({
        ...lateFeeRule,
        schoolId: structure.schoolId,
        feeStructureId: structure.id,
        createdBy: req.user.id
      }, { transaction: t })
    }

    // If updating directly to ACTIVE, set other versions with same name to SUPERSEDED
    if (status === 'ACTIVE') {
      const activeStructures = await FeeStructure.findAll({
        where: {
          schoolId: structure.schoolId,
          academicYearId: structure.academicYearId,
          name: name || structure.name,
          status: 'ACTIVE',
          id: { [Op.ne]: structure.id }
        },
        transaction: t
      })
      for (const oldS of activeStructures) {
        await oldS.update({ status: 'SUPERSEDED', updatedBy: req.user.id }, { transaction: t })
      }
    }

    await logActivity(req, 'fee_structure_update', `Updated Fee Structure ${structure.name}`, standardMeta(req, { academicYearId: structure.academicYearId, structureId: structure.id, beforeState: structure._previousDataValues, afterState: structure.toJSON() }), { transaction: t })
    await t.commit()
    res.json({ success: true, data: structure })
  } catch (err) {
    await t.rollback()
    next(err)
  }
}

exports.duplicateFeeStructure = async (req, res, next) => {
  const t = await sequelize.transaction()
  try {
    const original = await FeeStructure.findOne({
      where: { id: req.params.id, ...schoolWhere(req) },
      include: [
        { model: FeeStructureItem, as: 'items' },
        { model: LateFeeRule, as: 'lateFeeRule' }
      ],
      transaction: t
    })
    if (!original) {
      await t.rollback()
      return res.status(404).json({ success: false, message: 'Fee Structure not found' })
    }

    // Duplicate
    const copy = await FeeStructure.create({
      schoolId: original.schoolId,
      academicYearId: original.academicYearId,
      name: `${original.name} (Copy)`,
      version: 1,
      effectiveFrom: original.effectiveFrom,
      effectiveTo: original.effectiveTo,
      installmentSchedule: original.installmentSchedule,
      status: 'DRAFT',
      createdBy: req.user.id
    }, { transaction: t })

    if (original.items && original.items.length > 0) {
      const copyItems = original.items.map(item => ({
        feeStructureId: copy.id,
        feeHeadId: item.feeHeadId,
        amount: item.amount,
        createdBy: req.user.id
      }))
      await FeeStructureItem.bulkCreate(copyItems, { transaction: t })
    }

    if (original.lateFeeRule) {
      const rule = original.lateFeeRule.toJSON()
      delete rule.id
      delete rule.feeStructureId
      await LateFeeRule.create({
        ...rule,
        feeStructureId: copy.id,
        createdBy: req.user.id
      }, { transaction: t })
    }

    await logActivity(req, 'fee_structure_duplicate', `Duplicated fee structure ${original.name} to copy ${copy.name}`, standardMeta(req, { academicYearId: copy.academicYearId, structureId: copy.id, afterState: copy.toJSON() }), { transaction: t })
    await t.commit()
    res.status(201).json({ success: true, data: copy })
  } catch (err) {
    await t.rollback()
    next(err)
  }
}

exports.createStructureVersion = async (req, res, next) => {
  const t = await sequelize.transaction()
  try {
    const original = await FeeStructure.findOne({
      where: { id: req.params.id, ...schoolWhere(req) },
      include: [
        { model: FeeStructureItem, as: 'items' },
        { model: LateFeeRule, as: 'lateFeeRule' }
      ],
      transaction: t
    })
    if (!original) {
      await t.rollback()
      return res.status(404).json({ success: false, message: 'Fee Structure not found' })
    }

    // Create Draft version +1
    const copy = await FeeStructure.create({
      schoolId: original.schoolId,
      academicYearId: original.academicYearId,
      name: original.name,
      version: original.version + 1,
      effectiveFrom: original.effectiveFrom,
      effectiveTo: original.effectiveTo,
      installmentSchedule: original.installmentSchedule,
      status: 'DRAFT',
      createdBy: req.user.id
    }, { transaction: t })

    if (original.items && original.items.length > 0) {
      const copyItems = original.items.map(item => ({
        feeStructureId: copy.id,
        feeHeadId: item.feeHeadId,
        amount: item.amount,
        createdBy: req.user.id
      }))
      await FeeStructureItem.bulkCreate(copyItems, { transaction: t })
    }

    if (original.lateFeeRule) {
      const rule = original.lateFeeRule.toJSON()
      delete rule.id
      delete rule.feeStructureId
      await LateFeeRule.create({
        ...rule,
        feeStructureId: copy.id,
        createdBy: req.user.id
      }, { transaction: t })
    }

    await logActivity(req, 'fee_structure_version', `Created draft version ${copy.version} for ${original.name}`, standardMeta(req, { academicYearId: copy.academicYearId, structureId: copy.id, afterState: copy.toJSON() }), { transaction: t })
    await t.commit()
    res.status(201).json({ success: true, data: copy })
  } catch (err) {
    await t.rollback()
    next(err)
  }
}

exports.archiveFeeStructure = async (req, res, next) => {
  const t = await sequelize.transaction()
  try {
    const structure = await FeeStructure.findOne({
      where: { id: req.params.id, ...schoolWhere(req) },
      transaction: t
    })
    if (!structure) {
      await t.rollback()
      return res.status(404).json({ success: false, message: 'Fee Structure not found' })
    }

    // Verify not used in active assignments
    const used = await FeeAssignment.findOne({
      where: { feeStructureId: structure.id, status: 'ACTIVE' },
      transaction: t
    })
    if (used) {
      await t.rollback()
      return res.status(400).json({ success: false, message: 'Cannot archive a structure currently assigned to classes or students' })
    }

    await structure.update({ status: 'ARCHIVED', updatedBy: req.user.id }, { transaction: t })
    await logActivity(req, 'fee_structure_archive', `Archived fee structure ${structure.name}`, standardMeta(req, { academicYearId: structure.academicYearId, structureId: structure.id, beforeState: { status: structure._previousDataValues.status }, afterState: { status: 'ARCHIVED' } }), { transaction: t })
    await t.commit()
    res.json({ success: true, message: 'Fee Structure archived successfully' })
  } catch (err) {
    await t.rollback()
    next(err)
  }
}

// --- Unified Fee Assignments & Overrides ---

exports.getClassAssignment = async (req, res, next) => {
  try {
    const assignment = await FeeAssignment.findOne({
      where: {
        classId: req.params.classId,
        assignmentType: 'CLASS',
        status: 'ACTIVE',
        ...schoolWhere(req)
      },
      include: [{ model: FeeStructure, as: 'feeStructure' }, { model: AcademicYear, as: 'academicYear' }]
    })
    res.json({ success: true, data: assignment })
  } catch (err) {
    next(err)
  }
}

exports.getStudentStructure = async (req, res, next) => {
  try {
    const student = await Student.findOne({
      where: { id: req.params.studentId, ...schoolWhere(req) }
    })
    if (!student) return res.status(404).json({ success: false, message: 'Student not found' })

    const account = await StudentFinancialAccount.findOne({
      where: { studentId: student.id }
    })
    if (!account) return res.status(404).json({ success: false, message: 'Student financial account not found' })

    // Find active assignment
    // Try STUDENT override first, then CLASS inherited
    let assignment = await FeeAssignment.findOne({
      where: { studentFinancialAccountId: account.id, assignmentType: 'STUDENT', status: 'ACTIVE' },
      include: [{ model: FeeStructure, as: 'feeStructure' }, { model: AcademicYear, as: 'academicYear' }]
    })

    let isOverride = true
    if (!assignment) {
      isOverride = false
      assignment = await FeeAssignment.findOne({
        where: { classId: student.classId, assignmentType: 'CLASS', status: 'ACTIVE' },
        include: [{ model: FeeStructure, as: 'feeStructure' }, { model: AcademicYear, as: 'academicYear' }]
      })
    }

    // Get planned installments
    const installments = await StudentInstallmentSchedule.findAll({
      where: { studentFinancialAccountId: account.id },
      order: [['sequence', 'ASC'], ['dueDate', 'ASC']]
    })

    // Get assignment history
    const history = await StudentFeeAssignmentHistory.findAll({
      where: { studentFinancialAccountId: account.id },
      order: [['createdAt', 'DESC']]
    })

    res.json({
      success: true,
      data: {
        account,
        assignment,
        isOverride,
        installments,
        history
      }
    })
  } catch (err) {
    next(err)
  }
}

exports.createFeeAssignment = async (req, res, next) => {
  const t = await sequelize.transaction()
  try {
    const schoolId = req.user.role === 'superadmin' ? req.body.schoolId : req.user.schoolId
    if (!schoolId) {
      await t.rollback()
      return res.status(400).json({ success: false, message: 'schoolId is required' })
    }

    const {
      assignmentType, // CLASS | STUDENT
      classId,
      studentFinancialAccountId,
      feeStructureId,
      academicYearId,
      remarks
    } = req.body

    // Validate Academic Year
    const year = await AcademicYear.findOne({ where: { id: academicYearId, schoolId }, transaction: t })
    if (!year) {
      await t.rollback()
      return res.status(400).json({ success: false, message: 'Academic Year not found' })
    }
    if (year.status === 'CLOSED' || year.status === 'ARCHIVED') {
      await t.rollback()
      return res.status(400).json({ success: false, message: 'Cannot assign structures to a closed or archived academic year' })
    }

    // Validate Fee Structure
    const structure = await FeeStructure.findOne({ where: { id: feeStructureId, schoolId }, transaction: t })
    if (!structure) {
      await t.rollback()
      return res.status(400).json({ success: false, message: 'Fee Structure not found' })
    }
    if (structure.status !== 'ACTIVE') {
      await t.rollback()
      return res.status(400).json({ success: false, message: 'Cannot assign a non-active fee structure' })
    }

    let assignment

    if (assignmentType === 'CLASS') {
      if (!classId) {
        await t.rollback()
        return res.status(400).json({ success: false, message: 'classId is required for class assignments' })
      }

      // Reject if there is already an active assignment for this class & year
      const existing = await FeeAssignment.findOne({
        where: { classId, academicYearId, status: 'ACTIVE', schoolId },
        transaction: t
      })
      if (existing) {
        await t.rollback()
        return res.status(400).json({ success: false, message: 'Class already has an active fee structure assigned for this academic year' })
      }

      assignment = await FeeAssignment.create({
        schoolId,
        academicYearId,
        feeStructureId,
        classId,
        assignmentType: 'CLASS',
        status: 'ACTIVE',
        effectiveDate: new Date().toISOString().slice(0, 10),
        remarks,
        createdBy: req.user.id
      }, { transaction: t })

      await logActivity(req, 'fee_assignment_class', `Assigned fee structure ${structure.name} to class ID ${classId}`, standardMeta(req, { academicYearId: assignment.academicYearId, structureId: assignment.feeStructureId, assignmentId: assignment.id, afterState: assignment.toJSON() }), { transaction: t })

    } else if (assignmentType === 'STUDENT') {
      if (!studentFinancialAccountId) {
        await t.rollback()
        return res.status(400).json({ success: false, message: 'studentFinancialAccountId is required for student overrides' })
      }

      const account = await StudentFinancialAccount.findOne({ where: { id: studentFinancialAccountId, schoolId }, transaction: t })
      if (!account) {
        await t.rollback()
        return res.status(400).json({ success: false, message: 'Student financial account not found' })
      }

      const student = await Student.findOne({ where: { id: account.studentId }, transaction: t })

      // Find if they have an active override
      const previousOverride = await FeeAssignment.findOne({
        where: { studentFinancialAccountId, academicYearId, status: 'ACTIVE' },
        transaction: t
      })

      let previousActive = previousOverride
      let action = 'ASSIGNED'

      if (previousOverride) {
        action = 'REPLACED'
        await previousOverride.update({
          status: 'INACTIVE',
          closedAt: new Date(),
          closedBy: req.user.id
        }, { transaction: t })
      } else {
        // Check if there is an active class-level assignment for this student's class
        const previousClassAssign = await FeeAssignment.findOne({
          where: { classId: student?.classId, academicYearId, status: 'ACTIVE', assignmentType: 'CLASS' },
          transaction: t
        })
        if (previousClassAssign) {
          action = 'REPLACED'
          previousActive = previousClassAssign
        }
      }

      assignment = await FeeAssignment.create({
        schoolId,
        academicYearId,
        feeStructureId,
        studentFinancialAccountId,
        assignmentType: 'STUDENT',
        status: 'ACTIVE',
        effectiveDate: new Date().toISOString().slice(0, 10),
        remarks,
        createdBy: req.user.id
      }, { transaction: t })

      // Create history entry
      await StudentFeeAssignmentHistory.create({
        studentFinancialAccountId,
        academicYearId,
        oldFeeAssignmentId: previousActive ? previousActive.id : null,
        newFeeAssignmentId: assignment.id,
        action,
        effectiveDate: assignment.effectiveDate,
        reason: remarks || 'Student Override Applied',
        createdBy: req.user.id
      }, { transaction: t })

      await logActivity(req, 'fee_assignment_student', `Applied student fee override structure ${structure.name} to account ${account.accountNumber}`, standardMeta(req, { academicYearId: assignment.academicYearId, structureId: assignment.feeStructureId, assignmentId: assignment.id, studentFinancialAccountId: account.id, afterState: assignment.toJSON() }), { transaction: t })
    } else {
      await t.rollback()
      return res.status(400).json({ success: false, message: 'Invalid assignmentType' })
    }

    await t.commit()

    // Trigger Asynchronous Schedule Generation in the background
    feeBackgroundService.queueScheduleGeneration(assignment.id)

    res.status(201).json({
      success: true,
      data: assignment,
      message: 'Assignment created successfully. Schedule snapshot generation initiated in background.'
    })
  } catch (err) {
    await t.rollback()
    next(err)
  }
}

exports.closeFeeAssignment = async (req, res, next) => {
  const t = await sequelize.transaction()
  try {
    const assignment = await FeeAssignment.findOne({
      where: { id: req.params.id, ...schoolWhere(req) },
      transaction: t
    })
    if (!assignment) {
      await t.rollback()
      return res.status(404).json({ success: false, message: 'Assignment not found' })
    }

    if (assignment.status === 'INACTIVE') {
      await t.commit()
      return res.json({ success: true, message: 'Assignment already inactive' })
    }

    await assignment.update({
      status: 'INACTIVE',
      closedAt: new Date(),
      closedBy: req.user.id
    }, { transaction: t })

    // If student assignment, log history
    if (assignment.assignmentType === 'STUDENT') {
      await StudentFeeAssignmentHistory.create({
        studentFinancialAccountId: assignment.studentFinancialAccountId,
        academicYearId: assignment.academicYearId,
        oldFeeAssignmentId: assignment.id,
        newFeeAssignmentId: null,
        action: 'REMOVED',
        effectiveDate: new Date().toISOString().slice(0, 10),
        reason: 'Assignment Closed/Removed',
        createdBy: req.user.id
      }, { transaction: t })

      // Clear installments schedule (since assignment is removed)
      await StudentInstallmentSchedule.destroy({
        where: {
          studentFinancialAccountId: assignment.studentFinancialAccountId,
          academicYearId: assignment.academicYearId
        },
        transaction: t
      })
    }

    await logActivity(req, 'fee_assignment_close', `Closed fee assignment ID ${assignment.id}`, standardMeta(req, { academicYearId: assignment.academicYearId, structureId: assignment.feeStructureId, assignmentId: assignment.id, studentFinancialAccountId: assignment.studentFinancialAccountId, beforeState: { status: 'ACTIVE' }, afterState: { status: 'INACTIVE' } }), { transaction: t })
    await t.commit()
    res.json({ success: true, message: 'Assignment closed successfully' })
  } catch (err) {
    await t.rollback()
    next(err)
  }
}

// --- Operational Dashboard Metrics ---

exports.getOperationalMetrics = async (req, res, next) => {
  try {
    const schoolId = req.user.role === 'superadmin' ? req.query.schoolId : req.user.schoolId
    if (!schoolId) return res.status(400).json({ success: false, message: 'schoolId is required' })

    const activeYear = await AcademicYear.findOne({ where: { schoolId, status: 'ACTIVE' } })
    const activeYearId = activeYear ? activeYear.id : null

    // Count statistics
    const headsCount = await FeeHead.count({ where: { schoolId, status: 'ACTIVE' } })
    const draftStructuresCount = await FeeStructure.count({ where: { schoolId, status: 'DRAFT' } })
    const activeStructuresCount = await FeeStructure.count({ where: { schoolId, status: 'ACTIVE' } })
    const archivedStructuresCount = await FeeStructure.count({ where: { schoolId, status: 'ARCHIVED' } })
    const activeAssignmentsCount = await FeeAssignment.count({ where: { schoolId, status: 'ACTIVE' } })

    // Find classes without assignments for active academic year
    let classesWithoutAssignmentCount = 0
    let studentsWithoutAssignmentCount = 0

    if (activeYearId) {
      const allClasses = await Class.findAll({ where: { schoolId } })
      const classIds = allClasses.map(c => c.id)

      const activeClassAssigns = await FeeAssignment.findAll({
        where: { schoolId, academicYearId: activeYearId, assignmentType: 'CLASS', status: 'ACTIVE' }
      })
      const assignedClassIds = activeClassAssigns.map(a => a.classId)
      const unassignedClassIds = classIds.filter(id => !assignedClassIds.includes(id))
      classesWithoutAssignmentCount = unassignedClassIds.length

      // Active students check
      const students = await Student.findAll({ where: { schoolId, isActive: true } })
      for (const student of students) {
        const account = await StudentFinancialAccount.findOne({ where: { studentId: student.id } })
        if (!account) {
          studentsWithoutAssignmentCount++
          continue
        }

        // Has active override?
        const hasOverride = await FeeAssignment.findOne({
          where: { studentFinancialAccountId: account.id, academicYearId: activeYearId, assignmentType: 'STUDENT', status: 'ACTIVE' }
        })
        if (hasOverride) continue

        // Has inherited class assignment?
        const hasClassAssign = await FeeAssignment.findOne({
          where: { classId: student.classId, academicYearId: activeYearId, assignmentType: 'CLASS', status: 'ACTIVE' }
        })
        if (!hasClassAssign) {
          studentsWithoutAssignmentCount++
        }
      }
    }

    let recentHistory = []
    if (activeYearId) {
      recentHistory = await StudentFeeAssignmentHistory.findAll({
        where: { academicYearId: activeYearId },
        include: [
          {
            model: StudentFinancialAccount,
            as: 'StudentFinancialAccount',
            where: { schoolId },
            include: [{ model: Student, as: 'Student', attributes: ['name'] }]
          },
          { model: User, as: 'creator', attributes: ['name'] }
        ],
        order: [['createdAt', 'DESC']],
        limit: 5
      })
    }

    res.json({
      success: true,
      data: {
        activeYear: activeYear ? activeYear.name : 'None Configured',
        headCount: headsCount,
        draftStructuresCount,
        structureCount: activeStructuresCount,
        archivedStructuresCount,
        assignmentCount: activeAssignmentsCount,
        classesWithoutAssignmentCount,
        studentsWithoutAssignmentCount,
        recentHistory
      }
    })
  } catch (err) {
    next(err)
  }
}

// =========================================================================
// NEW ARCHITECTURAL READ APIS & SERVICES
// =========================================================================

exports.getDashboard = async (req, res, next) => {
  try {
    const schoolId = req.user.role === 'superadmin' ? req.query.schoolId : req.user.schoolId
    if (!schoolId) {
      return res.status(400).json({ success: false, message: 'schoolId is required' })
    }

    const activeYear = await AcademicYear.findOne({ where: { schoolId, status: 'ACTIVE' } })
    const activeYearId = activeYear ? activeYear.id : null

    // Count statistics
    const headsCount = await FeeHead.count({ where: { schoolId, status: 'ACTIVE' } })
    const draftStructuresCount = await FeeStructure.count({ where: { schoolId, status: 'DRAFT' } })
    const activeStructuresCount = await FeeStructure.count({ where: { schoolId, status: 'ACTIVE' } })
    const archivedStructuresCount = await FeeStructure.count({ where: { schoolId, status: 'ARCHIVED' } })
    const activeAssignmentsCount = await FeeAssignment.count({ where: { schoolId, status: 'ACTIVE' } })

    let classesWithoutAssignmentCount = 0
    let studentsWithoutAssignmentCount = 0

    if (activeYearId) {
      const allClasses = await Class.findAll({ where: { schoolId } })
      const classIds = allClasses.map(c => c.id)

      const activeClassAssigns = await FeeAssignment.findAll({
        where: { schoolId, academicYearId: activeYearId, assignmentType: 'CLASS', status: 'ACTIVE' }
      })
      const assignedClassIds = activeClassAssigns.map(a => a.classId)
      const unassignedClassIds = classIds.filter(id => !assignedClassIds.includes(id))
      classesWithoutAssignmentCount = unassignedClassIds.length

      // Active students check
      const students = await Student.findAll({ where: { schoolId, isActive: true } })
      for (const student of students) {
        const account = await StudentFinancialAccount.findOne({ where: { studentId: student.id, schoolId } })
        if (!account) {
          studentsWithoutAssignmentCount++
          continue
        }

        // Has active override?
        const hasOverride = await FeeAssignment.findOne({
          where: { studentFinancialAccountId: account.id, academicYearId: activeYearId, assignmentType: 'STUDENT', status: 'ACTIVE' }
        })
        if (hasOverride) continue

        // Has inherited class assignment?
        const hasClassAssign = await FeeAssignment.findOne({
          where: { classId: student.classId, academicYearId: activeYearId, assignmentType: 'CLASS', status: 'ACTIVE' }
        })
        if (!hasClassAssign) {
          studentsWithoutAssignmentCount++
        }
      }
    }

    // Warnings list
    const warnings = []
    if (classesWithoutAssignmentCount > 0) {
      warnings.push({
        type: 'CLASS_MISSING_ASSIGNMENT',
        message: `${classesWithoutAssignmentCount} classes have no fee structure assigned for the active academic year.`
      })
    }
    if (studentsWithoutAssignmentCount > 0) {
      warnings.push({
        type: 'STUDENT_MISSING_ASSIGNMENT',
        message: `${studentsWithoutAssignmentCount} students have no fee installments generated for the active academic year.`
      })
    }
    if (draftStructuresCount > 0) {
      warnings.push({
        type: 'DRAFT_STRUCTURES_AWAITING_ACTIVATION',
        message: `${draftStructuresCount} fee structures are in DRAFT status and awaiting activation.`
      })
    }
    if (archivedStructuresCount > 0) {
      warnings.push({
        type: 'ARCHIVED_STRUCTURES_COUNT',
        message: `${archivedStructuresCount} fee structures are archived.`
      })
    }
    const closedYearsCount = await AcademicYear.count({ where: { schoolId, status: 'CLOSED' } })
    if (closedYearsCount > 0) {
      warnings.push({
        type: 'CLOSED_ACADEMIC_YEARS',
        message: `${closedYearsCount} academic years are closed.`
      })
    }

    res.json({
      success: true,
      data: {
        activeYear: activeYear ? activeYear.name : 'None Configured',
        headsCount,
        draftStructuresCount,
        activeStructuresCount,
        archivedStructuresCount,
        activeAssignmentsCount,
        classesWithoutAssignmentCount,
        studentsWithoutAssignmentCount,
        warnings
      }
    })
  } catch (err) {
    next(err)
  }
}

exports.getStructureDetail = async (req, res, next) => {
  try {
    const structure = await FeeStructure.findOne({
      where: { id: req.params.id, ...schoolWhere(req) },
      include: [
        { model: FeeStructureItem, as: 'items', include: [{ model: FeeHead, as: 'feeHead' }] },
        { model: LateFeeRule, as: 'lateFeeRule' },
        { model: AcademicYear }
      ]
    })
    if (!structure) {
      return res.status(404).json({ success: false, message: 'Fee Structure not found' })
    }

    // Versions
    const cleanName = structure.name.replace(' Revised', '').replace(' (Copy)', '').trim()
    const versions = await FeeStructure.findAll({
      where: {
        ...schoolWhere(req),
        name: {
          [Op.and]: [
            {
              [Op.or]: [
                structure.name,
                { [Op.like]: `${cleanName}%` }
              ]
            },
            {
              [Op.notLike]: '%(Copy)%'
            }
          ]
        }
      },
      order: [['version', 'DESC']]
    })

    // Active assignments
    const assignments = await FeeAssignment.findAll({
      where: { feeStructureId: structure.id, status: 'ACTIVE', ...schoolWhere(req) }
    })

    res.json({
      success: true,
      data: {
        structure,
        versions,
        assignments
      }
    })
  } catch (err) {
    next(err)
  }
}

exports.getAssignments = async (req, res, next) => {
  try {
    const { academicYearId, classId, studentFinancialAccountId, status } = req.query
    const where = { ...schoolWhere(req) }

    if (academicYearId) where.academicYearId = academicYearId
    if (classId) where.classId = classId
    if (studentFinancialAccountId) where.studentFinancialAccountId = studentFinancialAccountId
    if (status) where.status = status

    const assignments = await FeeAssignment.findAll({
      where,
      include: [
        { model: FeeStructure, as: 'feeStructure' },
        { model: AcademicYear, as: 'academicYear' }
      ],
      order: [['createdAt', 'DESC']]
    })

    res.json({ success: true, data: assignments })
  } catch (err) {
    next(err)
  }
}

exports.getStudentAccountDetail = async (req, res, next) => {
  try {
    const { studentId } = req.params
    const schoolId = req.user.role === 'superadmin' ? req.query.schoolId : req.user.schoolId

    const account = await StudentFinancialAccount.findOne({
      where: { studentId, ...schoolWhere(req) },
      include: [{ model: Student, attributes: ['id', 'name', 'rollNo', 'classId'] }]
    })
    if (!account) {
      return res.status(404).json({ success: false, message: 'Student financial account not found' })
    }

    const classId = account.Student?.classId || account.student?.classId
    const assignments = await FeeAssignment.findAll({
      where: {
        schoolId,
        [Op.or]: [
          { studentFinancialAccountId: account.id },
          ...(classId ? [{ classId, assignmentType: 'CLASS' }] : [])
        ]
      },
      include: [
        { model: FeeStructure, as: 'feeStructure' },
        { model: AcademicYear, as: 'academicYear' }
      ],
      order: [['createdAt', 'DESC']]
    })

    const schedules = await StudentInstallmentSchedule.findAll({
      where: { studentFinancialAccountId: account.id },
      order: [['dueDate', 'ASC'], ['sequence', 'ASC']]
    })

    const history = await StudentFeeAssignmentHistory.findAll({
      where: { studentFinancialAccountId: account.id },
      order: [['createdAt', 'DESC']]
    })

    res.json({
      success: true,
      data: {
        account,
        assignments,
        schedules,
        history
      }
    })
  } catch (err) {
    next(err)
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// PHASE 2A: FINANCE ENGINE CONTROLLERS
// ─────────────────────────────────────────────────────────────────────────────

exports.getStudentLedger = async (req, res, next) => {
  try {
    const { studentId } = req.params
    const schoolId = req.user.role === 'superadmin' ? req.query.schoolId : req.user.schoolId

    const activeYear = await AcademicYear.findOne({
      where: { schoolId, status: 'ACTIVE' }
    })
    if (!activeYear) {
      return res.status(400).json({ success: false, message: 'No active academic year configured for this school.' })
    }

    const account = await StudentFinancialAccount.findOne({
      where: { studentId, schoolId },
      include: [{ model: Student, attributes: ['id', 'name', 'rollNo', 'classId', 'isActive'] }]
    })
    if (!account) {
      return res.status(404).json({ success: false, message: 'Student financial account not found' })
    }

    // Refresh ledger cache
    const ledger = await feeLedgerService.refresh(account.id, activeYear.id)

    // Fetch schedules
    const schedules = await StudentInstallmentSchedule.findAll({
      where: { studentFinancialAccountId: account.id, academicYearId: activeYear.id },
      order: [['dueDate', 'ASC'], ['sequence', 'ASC']]
    })

    // Fetch allocations
    const scheduleIds = schedules.map(s => s.id)
    const allocations = scheduleIds.length ? await FeePaymentAllocation.findAll({
      where: { installmentScheduleId: { [Op.in]: scheduleIds } },
      include: [{
        model: FeePayment,
        as: 'payment',
        where: { status: 'SUCCESS' }
      }]
    }) : []

    // Fetch concessions
    const concessions = await FeeConcession.findAll({
      where: { studentFinancialAccountId: account.id, academicYearId: activeYear.id },
      order: [['createdAt', 'DESC']]
    })

    // Fetch payments
    const payments = await FeePayment.findAll({
      where: { studentFinancialAccountId: account.id, academicYearId: activeYear.id },
      order: [['createdAt', 'DESC']]
    })

    res.json({
      success: true,
      data: {
        ledger,
        schedules,
        allocations,
        concessions,
        payments
      }
    })
  } catch (err) {
    next(err)
  }
}

exports.previewPayment = async (req, res, next) => {
  try {
    const { studentId, amount } = req.body
    const schoolId = req.user.role === 'superadmin' ? req.body.schoolId : req.user.schoolId

    if (!amount || parseFloat(amount) <= 0) {
      return res.status(400).json({ success: false, message: 'Payment preview amount must be greater than zero.' })
    }

    const activeYear = await AcademicYear.findOne({
      where: { schoolId, status: 'ACTIVE' }
    })
    if (!activeYear) {
      return res.status(400).json({ success: false, message: 'No active academic year configured.' })
    }

    const account = await StudentFinancialAccount.findOne({
      where: { studentId, schoolId }
    })
    if (!account) {
      return res.status(404).json({ success: false, message: 'Student financial account not found' })
    }

    const preview = await feeAllocationService.previewAllocation(amount, account.id, activeYear.id)
    res.json({
      success: true,
      data: preview
    })
  } catch (err) {
    next(err)
  }
}

exports.collectPayment = async (req, res, next) => {
  try {
    const { studentId, amount, paymentMethod, paymentSource, referenceNumber, remarks, paymentDate } = req.body
    const schoolId = req.user.role === 'superadmin' ? req.body.schoolId : req.user.schoolId

    // 1. Basic validation
    const parsedAmount = parseFloat(amount)
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      return res.status(400).json({ success: false, message: 'Payment amount must be greater than zero.' })
    }

    const allowedMethods = ['CASH', 'UPI', 'CHEQUE', 'BANK_TRANSFER', 'NEFT', 'RTGS', 'DD', 'CARD']
    if (!allowedMethods.includes(paymentMethod)) {
      return res.status(400).json({ success: false, message: `Invalid payment method. Allowed: ${allowedMethods.join(', ')}` })
    }

    const allowedSources = ['WEB_ADMIN', 'PARENT_APP', 'ACCOUNTANT', 'CASHIER', 'SYSTEM', 'PAYMENT_GATEWAY']
    const finalSource = paymentSource || 'WEB_ADMIN'
    if (!allowedSources.includes(finalSource)) {
      return res.status(400).json({ success: false, message: `Invalid payment source. Allowed: ${allowedSources.join(', ')}` })
    }

    // 2. Fetch Active Academic Year
    const activeYear = await AcademicYear.findOne({
      where: { schoolId, status: 'ACTIVE' }
    })
    if (!activeYear) {
      return res.status(400).json({ success: false, message: 'No active academic year configured for this school.' })
    }

    // 3. Inactive/Archived Academic Year Checks
    if (activeYear.status === 'ARCHIVED') {
      return res.status(400).json({ success: false, message: 'Payment blocked: active academic year is archived.' })
    }

    // 4. Fetch Student & Inactive student validation
    const student = await Student.findOne({
      where: { id: studentId, schoolId }
    })
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student record not found.' })
    }
    if (!student.isActive) {
      return res.status(400).json({ success: false, message: 'Payment blocked: Student is inactive.' })
    }

    // 5. Fetch School & Inactive school validation
    const school = await School.findByPk(schoolId)
    if (!school) {
      return res.status(404).json({ success: false, message: 'School not found.' })
    }
    if (school.status === 'suspended') {
      return res.status(400).json({ success: false, message: 'Payment blocked: School subscription is suspended.' })
    }

    // 6. Fetch Student Financial Account & validation
    const account = await StudentFinancialAccount.findOne({
      where: { studentId, schoolId }
    })
    if (!account) {
      return res.status(404).json({ success: false, message: 'Student financial account not found.' })
    }
    if (account.status === 'CLOSED' || account.status === 'INACTIVE') {
      return res.status(400).json({ success: false, message: `Payment blocked: Financial account is ${account.status}.` })
    }

    // 7. Check if ACTIVE fee assignment exists
    const classId = student.classId || student.ClassId
    const activeAssignment = await FeeAssignment.findOne({
      where: {
        schoolId,
        academicYearId: activeYear.id,
        status: 'ACTIVE',
        [Op.or]: [
          { studentFinancialAccountId: account.id },
          ...(classId ? [{ classId, assignmentType: 'CLASS' }] : [])
        ]
      }
    })
    if (!activeAssignment) {
      return res.status(400).json({ success: false, message: 'Payment blocked: no ACTIVE fee assignment exists for this academic year.' })
    }

    // 8. Fetch and Recalculate Ledger to check outstanding
    const beforeLedger = await feeLedgerService.recalculateNow(account.id, activeYear.id)
    if (parsedAmount > parseFloat(beforeLedger.totalOutstanding) + 0.01) {
      return res.status(400).json({
        success: false,
        message: `Payment exceeds student's outstanding balance of ₹${beforeLedger.totalOutstanding}.`
      })
    }

    // 9. Reference Uniqueness Check (where applicable)
    if (referenceNumber) {
      const existingPayment = await FeePayment.findOne({
        where: {
          academicYearId: activeYear.id,
          paymentMethod,
          referenceNumber,
          status: 'SUCCESS'
        }
      })
      if (existingPayment) {
        return res.status(400).json({ success: false, message: 'Duplicate reference number detected for this payment method.' })
      }
    }

    // 10. Run inside transaction
    const result = await sequelize.transaction(async (t) => {
      // Create immutable payment
      const payment = await FeePayment.create({
        studentFinancialAccountId: account.id,
        academicYearId: activeYear.id,
        paymentDate: paymentDate || new Date(),
        paymentMethod,
        paymentSource: finalSource,
        amount: parsedAmount,
        referenceNumber,
        remarks,
        collectedBy: req.user.id,
        createdBy: req.user.id,
        status: 'SUCCESS'
      }, { transaction: t })

      // Allocate payment FIFO
      const { allocations } = await feeAllocationService.allocatePayment(
        payment.id,
        parsedAmount,
        account.id,
        activeYear.id,
        t
      )

      // Recalculate ledger
      const afterLedger = await feeLedgerService.recalculateNow(account.id, activeYear.id, t)

      // Detailed Payment Audit Activity Log
      await logActivity(
        req,
        'PAYMENT_CREATED',
        `Collected fee payment of ₹${parsedAmount} via ${paymentMethod}`,
        standardMeta(req, {
          schoolId,
          academicYearId: activeYear.id,
          studentFinancialAccountId: account.id,
          beforeState: beforeLedger.toJSON(),
          afterState: afterLedger.toJSON(),
          reason: remarks || 'Fee Payment Collection',
          paymentId: payment.id,
          studentId: student.id,
          collectedBy: req.user.id,
          paymentMethod,
          paymentSource: finalSource,
          referenceNumber,
          allocationIds: allocations.map(a => a.id)
        }),
        { transaction: t }
      )

      return { payment, allocations, ledger: afterLedger }
    })

    // Decoupled background receipt generation (runs after successful payment transaction commit)
    receiptService.generateReceiptForPayment(result.payment.id, req.user.id).catch(err => {
      console.error(`Automatic receipt generation failed for payment ID ${result.payment.id}:`, err)
    })

    res.json({
      success: true,
      message: 'Payment successfully processed and allocated.',
      data: result
    })
  } catch (err) {
    next(err)
  }
}

exports.getPayments = async (req, res, next) => {
  try {
    const schoolId = req.user.role === 'superadmin' ? req.query.schoolId : req.user.schoolId
    const { studentId, classId, academicYearId, paymentMethod, paymentSource, status } = req.query

    const where = {}
    if (academicYearId) where.academicYearId = academicYearId
    if (paymentMethod) where.paymentMethod = paymentMethod
    if (paymentSource) where.paymentSource = paymentSource
    if (status) where.status = status

    // Sub-query filtering by Student/Class via StudentFinancialAccount association
    const accountWhere = { schoolId }
    if (studentId) {
      accountWhere.studentId = studentId
    }

    const include = [
      {
        model: StudentFinancialAccount,
        as: 'financialAccount',
        where: accountWhere,
        include: [{
          model: Student,
          attributes: ['id', 'name', 'rollNo', 'classId', 'isActive'],
          where: classId ? { classId } : {}
        }]
      }
    ]

    const payments = await FeePayment.findAll({
      where,
      include,
      order: [['createdAt', 'DESC']]
    })

    res.json({
      success: true,
      data: payments
    })
  } catch (err) {
    next(err)
  }
}

exports.getPaymentDetails = async (req, res, next) => {
  try {
    const { id } = req.params
    const schoolId = req.user.role === 'superadmin' ? req.query.schoolId : req.user.schoolId

    const payment = await FeePayment.findOne({
      where: { id },
      include: [
        {
          model: StudentFinancialAccount,
          as: 'financialAccount',
          where: { schoolId },
          include: [{ model: Student, attributes: ['id', 'name', 'rollNo', 'classId'] }]
        },
        {
          model: FeePaymentAllocation,
          as: 'allocations',
          include: [{ model: StudentInstallmentSchedule, as: 'installmentSchedule' }]
        }
      ]
    })

    if (!payment) {
      return res.status(404).json({ success: false, message: 'Payment record not found.' })
    }

    res.json({
      success: true,
      data: payment
    })
  } catch (err) {
    next(err)
  }
}

exports.createConcession = async (req, res, next) => {
  try {
    const { studentId, concessionType, amount, percentage, remarks } = req.body
    const schoolId = req.user.role === 'superadmin' ? req.body.schoolId : req.user.schoolId

    const allowedTypes = ['SCHOLARSHIP', 'SIBLING', 'EMPLOYEE', 'MANAGEMENT', 'GOVERNMENT', 'SPECIAL']
    if (!allowedTypes.includes(concessionType)) {
      return res.status(400).json({ success: false, message: `Invalid concession type. Allowed: ${allowedTypes.join(', ')}` })
    }

    if (amount !== undefined && percentage !== undefined) {
      return res.status(400).json({ success: false, message: 'Define either flat amount or percentage discount, not both.' })
    }

    const activeYear = await AcademicYear.findOne({
      where: { schoolId, status: 'ACTIVE' }
    })
    if (!activeYear) {
      return res.status(400).json({ success: false, message: 'No active academic year configured.' })
    }

    const account = await StudentFinancialAccount.findOne({
      where: { studentId, schoolId }
    })
    if (!account) {
      return res.status(404).json({ success: false, message: 'Student financial account not found' })
    }

    // Calculate dynamic calculatedAmount
    let calculatedAmount = 0
    if (percentage !== undefined) {
      const parsedPct = parseFloat(percentage)
      if (isNaN(parsedPct) || parsedPct < 0 || parsedPct > 100) {
        return res.status(400).json({ success: false, message: 'Concession percentage must be between 0 and 100.' })
      }
      const schedules = await StudentInstallmentSchedule.findAll({
        where: { studentFinancialAccountId: account.id, academicYearId: activeYear.id }
      })
      const totalCharges = schedules.reduce((sum, s) => sum + parseFloat(s.plannedAmount || 0), 0)
      calculatedAmount = Math.round((totalCharges * (parsedPct / 100)) * 100) / 100
    } else if (amount !== undefined) {
      const parsedAmt = parseFloat(amount)
      if (isNaN(parsedAmt) || parsedAmt < 0) {
        return res.status(400).json({ success: false, message: 'Concession flat amount cannot be negative.' })
      }
      calculatedAmount = parsedAmt
    } else {
      return res.status(400).json({ success: false, message: 'Concession amount or percentage must be specified.' })
    }

    const beforeLedger = await feeLedgerService.recalculateNow(account.id, activeYear.id)

    // Execute in transaction
    const concession = await sequelize.transaction(async (t) => {
      const created = await FeeConcession.create({
        studentFinancialAccountId: account.id,
        academicYearId: activeYear.id,
        concessionType,
        amount: amount !== undefined ? parseFloat(amount) : null,
        percentage: percentage !== undefined ? parseFloat(percentage) : null,
        calculatedAmount,
        remarks,
        approvedBy: req.user.id,
        createdBy: req.user.id
      }, { transaction: t })

      const afterLedger = await feeLedgerService.recalculateNow(account.id, activeYear.id, t)

      await logActivity(
        req,
        'CONCESSION_ADDED',
        `Granted student concession of ₹${calculatedAmount} (${concessionType})`,
        standardMeta(req, {
          schoolId,
          academicYearId: activeYear.id,
          studentFinancialAccountId: account.id,
          beforeState: beforeLedger.toJSON(),
          afterState: afterLedger.toJSON(),
          reason: remarks || 'Grant Concession'
        }),
        { transaction: t }
      )

      return created
    })

    res.json({
      success: true,
      message: 'Concession successfully registered.',
      data: concession
    })
  } catch (err) {
    next(err)
  }
}

exports.getConcessions = async (req, res, next) => {
  try {
    const schoolId = req.user.role === 'superadmin' ? req.query.schoolId : req.user.schoolId
    const { studentId, academicYearId } = req.query

    const where = {}
    if (academicYearId) where.academicYearId = academicYearId

    const accountWhere = { schoolId }
    if (studentId) accountWhere.studentId = studentId

    const concessions = await FeeConcession.findAll({
      where,
      include: [
        {
          model: StudentFinancialAccount,
          as: 'financialAccount',
          where: accountWhere,
          include: [{ model: Student, attributes: ['id', 'name', 'rollNo', 'classId'] }]
        }
      ],
      order: [['createdAt', 'DESC']]
    })

    res.json({
      success: true,
      data: concessions
    })
  } catch (err) {
    next(err)
  }
}

exports.updateConcession = async (req, res, next) => {
  try {
    const { id } = req.params
    const { concessionType, amount, percentage, remarks } = req.body
    const schoolId = req.user.role === 'superadmin' ? req.body.schoolId : req.user.schoolId

    const concession = await FeeConcession.findOne({
      where: { id },
      include: [{ model: StudentFinancialAccount, as: 'financialAccount', where: { schoolId } }]
    })
    if (!concession) {
      return res.status(404).json({ success: false, message: 'Concession record not found.' })
    }

    const allowedTypes = ['SCHOLARSHIP', 'SIBLING', 'EMPLOYEE', 'MANAGEMENT', 'GOVERNMENT', 'SPECIAL']
    if (concessionType && !allowedTypes.includes(concessionType)) {
      return res.status(400).json({ success: false, message: 'Invalid concession type.' })
    }

    if (amount !== undefined && percentage !== undefined) {
      return res.status(400).json({ success: false, message: 'Define either flat amount or percentage discount, not both.' })
    }

    const targetType = concessionType || concession.concessionType
    let targetAmount = amount
    let targetPercentage = percentage

    // If neither is specified in body, keep old values
    if (amount === undefined && percentage === undefined) {
      targetAmount = concession.amount
      targetPercentage = concession.percentage
    }

    let calculatedAmount = 0
    if (targetPercentage !== null && targetPercentage !== undefined) {
      const parsedPct = parseFloat(targetPercentage)
      if (isNaN(parsedPct) || parsedPct < 0 || parsedPct > 100) {
        return res.status(400).json({ success: false, message: 'Concession percentage must be between 0 and 100.' })
      }
      const schedules = await StudentInstallmentSchedule.findAll({
        where: { studentFinancialAccountId: concession.studentFinancialAccountId, academicYearId: concession.academicYearId }
      })
      const totalCharges = schedules.reduce((sum, s) => sum + parseFloat(s.plannedAmount || 0), 0)
      calculatedAmount = Math.round((totalCharges * (parsedPct / 100)) * 100) / 100
      targetAmount = null
    } else if (targetAmount !== null && targetAmount !== undefined) {
      const parsedAmt = parseFloat(targetAmount)
      if (isNaN(parsedAmt) || parsedAmt < 0) {
        return res.status(400).json({ success: false, message: 'Concession flat amount cannot be negative.' })
      }
      calculatedAmount = parsedAmt
      targetPercentage = null
    }

    const beforeLedger = await feeLedgerService.recalculateNow(concession.studentFinancialAccountId, concession.academicYearId)

    await sequelize.transaction(async (t) => {
      await concession.update({
        concessionType: targetType,
        amount: targetAmount,
        percentage: targetPercentage,
        calculatedAmount,
        remarks,
        approvedBy: req.user.id
      }, { transaction: t })

      const afterLedger = await feeLedgerService.recalculateNow(concession.studentFinancialAccountId, concession.academicYearId, t)

      await logActivity(
        req,
        'CONCESSION_UPDATED',
        `Updated concession ID ${id} value to ₹${calculatedAmount}`,
        standardMeta(req, {
          schoolId,
          academicYearId: concession.academicYearId,
          studentFinancialAccountId: concession.studentFinancialAccountId,
          beforeState: beforeLedger.toJSON(),
          afterState: afterLedger.toJSON(),
          reason: remarks || 'Concession Update'
        }),
        { transaction: t }
      )
    })

    res.json({
      success: true,
      message: 'Concession details successfully updated.'
    })
  } catch (err) {
    next(err)
  }
}

exports.getFinanceDashboard = async (req, res, next) => {
  try {
    const schoolId = req.user.role === 'superadmin' ? req.query.schoolId : req.user.schoolId
    const activeYear = await AcademicYear.findOne({ where: { schoolId, status: 'ACTIVE' } })
    if (!activeYear) {
      return res.json({ success: true, data: { todayCollection: 0, outstandingAmount: 0, overdueCount: 0, recentPayments: [], concessions: [] } })
    }

    const todayStr = new Date().toISOString().split('T')[0]
    const todayCollection = await FeePayment.sum('amount', {
      where: {
        academicYearId: activeYear.id,
        paymentDate: todayStr,
        status: 'SUCCESS'
      }
    }) || 0

    const ledgers = await StudentFeeLedger.findAll({
      where: { academicYearId: activeYear.id },
      include: [{
        model: StudentFinancialAccount,
        as: 'financialAccount',
        where: { schoolId }
      }]
    })

    const outstandingAmount = ledgers.reduce((sum, l) => sum + parseFloat(l.totalOutstanding || 0), 0)
    const overdueCount = ledgers.filter(l => l.status === 'OVERDUE').length

    const recentPayments = await FeePayment.findAll({
      where: { academicYearId: activeYear.id, status: 'SUCCESS' },
      include: [{
        model: StudentFinancialAccount,
        as: 'financialAccount',
        where: { schoolId },
        include: [{ model: Student, as: 'Student', attributes: ['id', 'name'] }]
      }],
      order: [['createdAt', 'DESC']],
      limit: 5
    })

    const concessions = await FeeConcession.findAll({
      where: { academicYearId: activeYear.id },
      include: [{
        model: StudentFinancialAccount,
        as: 'financialAccount',
        where: { schoolId },
        include: [{ model: Student, attributes: ['id', 'name'] }]
      }],
      order: [['createdAt', 'DESC']],
      limit: 5
    })

    res.json({
      success: true,
      data: {
        todayCollection: parseFloat(todayCollection),
        outstandingAmount,
        overdueCount,
        recentPayments,
        concessions
      }
    })
  } catch (err) {
    next(err)
  }
}

/**
 * Filterable query search of school receipts.
 */
exports.getReceipts = async (req, res, next) => {
  try {
    const schoolId = req.user.role === 'superadmin' ? req.query.schoolId : req.user.schoolId
    if (!schoolId) {
      return res.status(400).json({ success: false, message: 'schoolId is required.' })
    }

    const {
      student,
      classId,
      section,
      academicYearId,
      collector,
      receiptNumber,
      paymentMethod,
      status,
      startDate,
      endDate,
      minAmount,
      maxAmount,
      referenceNumber
    } = req.query

    const where = { schoolId }
    if (status) where.status = status
    if (academicYearId) where.academicYearId = academicYearId

    if (startDate || endDate) {
      where.receiptDate = {}
      if (startDate) where.receiptDate[Op.gte] = startDate
      if (endDate) where.receiptDate[Op.lte] = endDate
    }

    if (receiptNumber) {
      const parts = receiptNumber.split('/')
      if (parts.length === 3) {
        where.prefix = parts[0]
        where.academicYearCode = parts[1]
        const seqNum = parseInt(parts[2], 10)
        if (!isNaN(seqNum)) where.sequenceNumber = seqNum
      } else {
        const seqNum = parseInt(receiptNumber, 10)
        if (!isNaN(seqNum)) {
          where.sequenceNumber = seqNum
        } else {
          where[Op.or] = [
            { prefix: { [Op.like]: `%${receiptNumber}%` } },
            { academicYearCode: { [Op.like]: `%${receiptNumber}%` } }
          ]
        }
      }
    }

    const include = [
      {
        model: FeePayment,
        as: 'payment',
        required: true,
        where: {},
        include: [
          {
            model: StudentFinancialAccount,
            as: 'financialAccount',
            required: true,
            where: {},
            include: [
              {
                model: Student,
                as: 'Student',
                required: true,
                where: {},
                include: []
              }
            ]
          }
        ]
      }
    ]

    if (student) {
      include[0].include[0].include[0].where = {
        [Op.or]: [
          { name: { [Op.like]: `%${student}%` } },
          { admissionNo: { [Op.like]: `%${student}%` } }
        ]
      }
    }

    if (classId) {
      include[0].include[0].include[0].where.classId = classId
    }

    if (section) {
      include[0].include[0].include[0].include.push({
        model: Class,
        as: 'Class',
        required: true,
        where: { section: { [Op.like]: `%${section}%` } }
      })
    } else {
      include[0].include[0].include[0].include.push({
        model: Class,
        as: 'Class',
        required: false
      })
    }

    if (collector) {
      include[0].where.collectedBy = collector
    }

    if (paymentMethod) {
      include[0].where.paymentMethod = paymentMethod
    }

    if (referenceNumber) {
      include[0].where.referenceNumber = { [Op.like]: `%${referenceNumber}%` }
    }

    if (minAmount || maxAmount) {
      include[0].where.amount = {}
      if (minAmount) include[0].where.amount[Op.gte] = parseFloat(minAmount)
      if (maxAmount) include[0].where.amount[Op.lte] = parseFloat(maxAmount)
    }

    const receipts = await Receipt.findAll({
      where,
      include,
      order: [['createdAt', 'DESC']]
    })

    res.json({ success: true, data: receipts })
  } catch (err) {
    next(err)
  }
}

/**
 * Fetch detailed information of a receipt.
 */
exports.getReceiptDetails = async (req, res, next) => {
  try {
    const schoolId = req.user.role === 'superadmin' ? req.query.schoolId : req.user.schoolId
    const receipt = await Receipt.findByPk(req.params.id, {
      include: [
        {
          model: ReceiptPrintHistory,
          as: 'printHistory',
          include: [{ model: User, attributes: ['id', 'name', 'email'] }]
        },
        {
          model: FeePayment,
          as: 'payment',
          include: [
            {
              model: StudentFinancialAccount,
              as: 'financialAccount',
              include: [{ model: Student, as: 'Student', include: [{ model: Class, as: 'Class' }] }]
            }
          ]
        }
      ]
    })

    if (!receipt) {
      return res.status(404).json({ success: false, message: 'Receipt not found.' })
    }

    if (req.user.role !== 'superadmin' && receipt.schoolId !== schoolId) {
      return res.status(403).json({ success: false, message: 'Access denied.' })
    }

    res.json({ success: true, data: receipt })
  } catch (err) {
    next(err)
  }
}

/**
 * Streams the receipt PDF to client, recreating it inline from database snapshot if file is missing.
 */
exports.downloadReceiptPdf = async (req, res, next) => {
  try {
    const schoolId = req.user.role === 'superadmin' ? req.query.schoolId : req.user.schoolId
    const receipt = await Receipt.findByPk(req.params.id)

    if (!receipt) {
      return res.status(404).json({ success: false, message: 'Receipt not found.' })
    }

    if (req.user.role !== 'superadmin' && receipt.schoolId !== schoolId) {
      return res.status(403).json({ success: false, message: 'Access denied.' })
    }

    const uploadsDir = path.resolve(__dirname, '../public/uploads')
    
    // Always regenerate to apply latest branding settings dynamically
    console.log(`[PDF-Generation] Generating PDF for receipt ${receipt.id} with latest branding.`)
    const result = await receiptPdfService.generatePdf(receipt, receipt.receiptSnapshot)
    receipt.pdfPath = result.relativePath
    await receipt.save()
    
    const absolutePath = result.absolutePath

    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Content-Disposition', `inline; filename="receipt_${receipt.id}.pdf"`)
    res.sendFile(absolutePath)
  } catch (err) {
    next(err)
  }
}

/**
 * Audits reprint request and streams the PDF.
 */
exports.reprintReceipt = async (req, res, next) => {
  try {
    const schoolId = req.user.role === 'superadmin' ? req.query.schoolId : req.user.schoolId
    const receipt = await Receipt.findByPk(req.params.id)

    if (!receipt) {
      return res.status(404).json({ success: false, message: 'Receipt not found.' })
    }

    if (req.user.role !== 'superadmin' && receipt.schoolId !== schoolId) {
      return res.status(403).json({ success: false, message: 'Access denied.' })
    }

    // Record printing event
    await ReceiptPrintHistory.create({
      receiptId: receipt.id,
      printedBy: req.user.id,
      printedAt: new Date(),
      ipAddress: req.ip || req.connection.remoteAddress
    })

    // Log user activity
    const formattedNum = `${receipt.prefix}/${receipt.academicYearCode}/${String(receipt.sequenceNumber).padStart(6, '0')}`
    await logActivity(
      req,
      'RECEIPT_REPRINTED',
      `Reprinted receipt ${formattedNum}`,
      {
        schoolId: receipt.schoolId,
        receiptId: receipt.id,
        printedBy: req.user.id
      }
    )

    const uploadsDir = path.resolve(__dirname, '../public/uploads')
    let absolutePath = ''
    if (receipt.pdfPath) {
      absolutePath = path.join(uploadsDir, receipt.pdfPath.replace('/uploads/', ''))
    }

    const fileExists = receipt.pdfPath && fs.existsSync(absolutePath)

    if (!fileExists) {
      console.log(`[PDF-Recovery] PDF file missing on reprint for receipt ${receipt.id}. Regenerating.`)
      const result = await receiptPdfService.generatePdf(receipt, receipt.receiptSnapshot)
      receipt.pdfPath = result.relativePath
      await receipt.save()
      absolutePath = result.absolutePath
    }

    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Content-Disposition', `inline; filename="receipt_${receipt.id}.pdf"`)
    res.sendFile(absolutePath)
  } catch (err) {
    next(err)
  }
}

/**
 * Void an existing receipt.
 */
exports.voidReceipt = async (req, res, next) => {
  try {
    const schoolId = req.user.role === 'superadmin' ? req.body.schoolId : req.user.schoolId
    const { reason } = req.body
    
    if (!reason) {
      return res.status(400).json({ success: false, message: 'Void reason is required.' })
    }

    const receipt = await Receipt.findByPk(req.params.id)
    if (!receipt) {
      return res.status(404).json({ success: false, message: 'Receipt not found.' })
    }

    if (req.user.role !== 'superadmin' && receipt.schoolId !== schoolId) {
      return res.status(403).json({ success: false, message: 'Access denied.' })
    }

    const updated = await receiptService.voidReceipt(receipt.id, reason, req.user.id, req)
    res.json({ success: true, message: 'Receipt voided successfully.', data: updated })
  } catch (err) {
    next(err)
  }
}

/**
 * Manually trigger idempotent receipt generation for a payment.
 */
exports.generateReceiptForPayment = async (req, res, next) => {
  try {
    const { paymentId } = req.params
    const receipt = await receiptService.generateReceiptForPayment(paymentId, req.user.id)
    res.json({ success: true, message: 'Receipt generated successfully.', data: receipt })
  } catch (err) {
    next(err)
  }
}

/**
 * Get school receipt customization template settings.
 */
exports.getReceiptTemplate = async (req, res, next) => {
  try {
    const schoolId = req.user.role === 'superadmin' ? req.query.schoolId : req.user.schoolId
    if (!schoolId) {
      return res.status(400).json({ success: false, message: 'schoolId is required.' })
    }

    let template = await ReceiptTemplate.findOne({ where: { schoolId } })
    if (!template) {
      template = await ReceiptTemplate.create({
        schoolId,
        logoUrl: null,
        headerText: '',
        footerText: 'Thank you for your payment.',
        address: '',
        phone: '',
        email: '',
        gstNumber: '',
        qrPlacement: 'BOTTOM_RIGHT'
      })
    }

    res.json({ success: true, data: template })
  } catch (err) {
    next(err)
  }
}

/**
 * Update school receipt template settings.
 */
exports.updateReceiptTemplate = async (req, res, next) => {
  try {
    const schoolId = req.user.role === 'superadmin' ? req.body.schoolId : req.user.schoolId
    if (!schoolId) {
      return res.status(400).json({ success: false, message: 'schoolId is required.' })
    }

    let template = await ReceiptTemplate.findOne({ where: { schoolId } })
    if (!template) {
      template = await ReceiptTemplate.create({ schoolId })
    }

    template.version += 1
    await template.update({
      ...req.body,
      version: template.version,
      updatedBy: req.user.id
    })

    res.json({ success: true, message: 'Receipt template updated successfully.', data: template })
  } catch (err) {
    next(err)
  }
}


