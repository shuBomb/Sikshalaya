exports.normalizePhone = (phone) => {
  if (!phone) return ''

  // Strip all non-numeric characters except '+'
  let cleaned = phone.replace(/[^\d+]/g, '')

  // Standardize 10-digit Indian numbers to +91 prefix
  if (cleaned.length === 10 && !cleaned.startsWith('+')) {
    cleaned = '+91' + cleaned
  }

  // Standardize 12-digit 91 prefixed numbers to +91
  if (cleaned.length === 12 && cleaned.startsWith('91')) {
    cleaned = '+' + cleaned
  }

  return cleaned
}
