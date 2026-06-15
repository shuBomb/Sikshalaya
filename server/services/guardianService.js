const crypto = require('crypto')
const { User, Guardian, StudentGuardian } = require('../models')
const { normalizePhone } = require('../utils/phone')

async function findOrCreateParentUser({
    name,
    phone,
    email,
    transaction,
}) {
    const normalizedPhone = normalizePhone(phone)
    let parentUser = await User.findOne({
        where: {
            role: 'parent',
            phone: normalizedPhone,
        },
        transaction,
    });

    if (parentUser) {
        return parentUser
    }

    const password = crypto.randomBytes(12).toString('hex')
    const parentEmail =
        email && email.trim()
            ? email.trim().toLowerCase()
            : `parent_${normalizedPhone}@internal.local`

    parentUser = await User.create({
        name,
        phone: normalizedPhone,
        email: parentEmail,
        role: 'parent',
        password: password,
        isActive: true,
    }, { transaction });

    return parentUser;
}

async function findOrCreateGuardian({
    userId,
    name,
    phone,
    email,
    transaction,
}) {
    const normalizedPhone = normalizePhone(phone)
    let guardian = await Guardian.findOne({
        where: {
            phone: normalizedPhone,
        },
        transaction,
    })

    if (guardian) {
        return guardian
    }

    guardian = await Guardian.create({
        userId,
        name,
        phone: normalizedPhone,
        email,
        profileCompleted: false,
        isActive: true,
    }, { transaction })

    return guardian
}

async function linkStudentGuardian({
    studentId,
    guardianId,
    relation,
    transaction,
}) {
    let link = await StudentGuardian.findOne({
        where: {
            studentId,
            guardianId,
        },
        transaction,
    })

    if (link) {
        return link
    }

    link = await StudentGuardian.create({
        studentId,
        guardianId,
        relation: relation || 'Guardian',
        isPrimary: true,
    }, { transaction })

    return link
}

module.exports = {
    findOrCreateParentUser,
    findOrCreateGuardian,
    linkStudentGuardian
}