const jwt = require('jsonwebtoken')

/**
 * RBAC middleware factory
 * Usage: auth(['admin']) or auth(['recruiter','admin']) or auth([]) for any authenticated user
 *
 * Roles:
 *   admin     — full system access, user management
 *   recruiter — job management, view applicants
 *   candidate — apply for jobs, upload CV, view own data
 */
module.exports = (roles = []) => (req, res, next) => {
  const header = req.headers.authorization
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Authentication required. Please log in.' })
  }

  const token = header.split(' ')[1]
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET)

    // Role check
    if (roles.length && !roles.includes(decoded.role)) {
      console.warn(`[RBAC] Access denied: role=${decoded.role} tried to access route restricted to [${roles.join(',')}]`)
      return res.status(403).json({
        message: `Access denied. This action requires one of these roles: ${roles.join(', ')}.`,
        your_role: decoded.role,
        required_roles: roles,
      })
    }

    req.user = decoded
    next()
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ message: 'Session expired. Please log in again.' })
    }
    return res.status(401).json({ message: 'Invalid token. Please log in again.' })
  }
}
