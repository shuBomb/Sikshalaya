const express = require('express')
const router = express.Router()
const { protect } = require('../middleware/auth')
const parentOnly = require('../middleware/parentOnly')
const { parentAvatarUpload } = require('../middleware/upload')
const { parentProfileUpdateRules } = require('../middleware/validate')
const profileCtrl = require('../controllers/parentProfileController')
const multer = require('multer')

// Enforce authentication and role permissions
router.use(protect, parentOnly)

router.get('/', profileCtrl.getProfile)
router.put('/', parentProfileUpdateRules, profileCtrl.updateProfile)

// Wrap multer upload call to safely intercept and clean up error responses
const handleUpload = (req, res, next) => {
  parentAvatarUpload(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({
            success: false,
            message: 'Only PNG and JPG images up to 2MB are allowed'
          })
        }
      }
      return res.status(400).json({
        success: false,
        message: err.message || 'Only PNG and JPG images up to 2MB are allowed'
      })
    }
    next()
  })
}

router.post('/avatar', handleUpload, profileCtrl.uploadAvatar)
router.delete('/avatar', profileCtrl.deleteAvatar)

module.exports = router
