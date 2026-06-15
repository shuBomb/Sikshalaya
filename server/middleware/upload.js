const multer = require('multer')
const path = require('path')
const fs = require('fs')

// Ensure upload directory exists
const uploadDir = path.join(__dirname, '../public/uploads/profile-images')
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true })
}

// Storage configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir)
  },
  filename: (req, file, cb) => {
    // Generate filename format: parent-[userId]-[timestamp].[ext]
    const ext = path.extname(file.originalname).toLowerCase()
    cb(null, `parent-${req.user.id}-${Date.now()}${ext}`)
  }
})

// File type validation filter
const fileFilter = (req, file, cb) => {
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png']
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true)
  } else {
    cb(new Error('Only PNG and JPG images up to 2MB are allowed'), false)
  }
}

// Multer instance config
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 2 * 1024 * 1024 // 2 MB in bytes
  }
})

// Export single file handler
exports.parentAvatarUpload = upload.single('avatar')
