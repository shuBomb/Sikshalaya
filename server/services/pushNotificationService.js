const { admin, isMockFirebase } = require('../config/firebase')
const { getMessaging } = require('firebase-admin/messaging')
const { DeviceToken } = require('../models')

/**
 * Sends a push notification to specific users.
 * This method is completely error-tolerant and will never throw exceptions to the caller.
 * 
 * @param {number|number[]} userIds - User ID or array of User IDs to receive the push
 * @param {object} payload - Notification details
 * @param {string} payload.title - Title of the notification
 * @param {string} payload.body - Body of the notification
 * @param {string} payload.category - Category constant (attendance, fees, etc.)
 * @param {string} payload.role - Target app role (parent, teacher)
 * @param {string} payload.actionUrl - Deep link target url
 */
const sendPushNotification = async (userIds, payload) => {
  try {
    const ids = Array.isArray(userIds) ? userIds : [userIds]
    if (ids.length === 0) return

    // 1. Fetch active tokens for target users
    const tokens = await DeviceToken.findAll({
      where: {
        userId: ids,
        isActive: true
      }
    })

    if (tokens.length === 0) {
      console.log(`[FCM Service] No active device tokens found for users: ${ids.join(', ')}`)
      return
    }

    const registrationTokens = tokens.map(t => t.token)
    const timestamp = payload.timestamp || new Date().toISOString()

    const message = {
      notification: {
        title: payload.title,
        body: payload.body
      },
      data: {
        category: String(payload.category || ''),
        role: String(payload.role || ''),
        actionUrl: String(payload.actionUrl || ''),
        timestamp: String(timestamp)
      }
    }

    // 2. Mock mode handling
    if (isMockFirebase) {
      console.log(`[MOCK FCM] Sending push to users [${ids.join(', ')}] via ${registrationTokens.length} tokens. Payload:`, message)
      return { success: true, mock: true }
    }

    // 3. Real FCM multicast delivery
    message.tokens = registrationTokens
    const response = await getMessaging().sendEachForMulticast(message)

    console.log(`[FCM Service] Sent pushes. Success count: ${response.successCount}, Failure count: ${response.failureCount}`)

    // 4. Handle failures and clean up invalid tokens
    if (response.failureCount > 0) {
      const tokensToDeactivate = []
      
      response.responses.forEach((resp, idx) => {
        if (!resp.success) {
          const token = registrationTokens[idx]
          const errorCode = resp.error?.code
          console.error(`[FCM Service] Token failure: ${token} | Error Code: ${errorCode}`)

          // Token is no longer registered/valid with Firebase, mark it inactive
          if (
            errorCode === 'messaging/registration-token-not-registered' ||
            errorCode === 'messaging/invalid-registration-token' ||
            errorCode === 'messaging/invalid-argument'
          ) {
            tokensToDeactivate.push(token)
          }
        }
      })

      if (tokensToDeactivate.length > 0) {
        console.log(`[FCM Service] Deactivating ${tokensToDeactivate.length} invalid tokens...`)
        await DeviceToken.update(
          { isActive: false, userId: null },
          { where: { token: tokensToDeactivate } }
        )
      }
    }

    return { success: true, response }
  } catch (error) {
    // Fail-safe: business logic must never fail because push delivery crashed
    console.error('[FCM Service] Fatal exception in sendPushNotification:', error)
    return { success: false, error: error.message }
  }
}

module.exports = {
  sendPushNotification
}
