const admin = require('firebase-admin')

let firebaseApp = null
let isMockFirebase = false

const projectId = process.env.FIREBASE_PROJECT_ID
const clientEmail = process.env.FIREBASE_CLIENT_EMAIL
const privateKey = process.env.FIREBASE_PRIVATE_KEY
  ? process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n')
  : null

if (projectId && clientEmail && privateKey) {
  try {
    firebaseApp = admin.initializeApp({
      credential: (admin.credential ? admin.credential.cert : admin.cert)({
        projectId,
        clientEmail,
        privateKey
      })
    })
    console.log('✅ Firebase Admin SDK initialized successfully')
  } catch (error) {
    console.error('❌ Failed to initialize Firebase Admin SDK. Falling back to mock mode:', error.message)
    isMockFirebase = true
  }
} else {
  console.warn('⚠️ Missing Firebase credentials in env. FCM will run in MOCK / DRY-RUN mode.')
  isMockFirebase = true
}

module.exports = {
  admin,
  firebaseApp,
  isMockFirebase
}
