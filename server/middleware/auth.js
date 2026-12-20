import jwt from 'jsonwebtoken';

export function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Format: "Bearer TOKEN"

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Access denied. Authorization token is missing.'
    });
  }

  try {
    const secret = process.env.JWT_SECRET || 'pulse_gym_ultra_secure_secret_2026';
    const decoded = jwt.verify(token, secret);
    req.user = decoded; // Attach user details: { id, name, email, phone, role }
    next();
  } catch (err) {
    console.error('⚠️ JWT verification failed:', err.message);
    return res.status(403).json({
      success: false,
      message: 'Invalid or expired authorization token.'
    });
  }
}

export function requireRole(allowedRoles = []) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized. Authentication required.'
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden. Access restricted to role: [${allowedRoles.join(', ')}]`
      });
    }

    next();
  };
}
