/**
 * Middleware to restrict access to parent accounts only.
 * Assumes protect middleware has already run and populated req.user.
 */
module.exports = (req, res, next) => {
  if (!req.user || req.user.role !== 'parent') {
    return res.status(403).json({
      success: false,
      message: 'Access denied: Parent role required'
    })
  }
  next()
}
