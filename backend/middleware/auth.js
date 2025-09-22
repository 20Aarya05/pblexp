const jwt = require('jsonwebtoken');
const JWT_SECRET = 'your_super_secret_key_12345'; // Use the same secret as in server.js

module.exports = function(req, res, next) {
  // Get token from the header
  const token = req.header('x-auth-token');

  // Check if no token
  if (!token) {
    console.log('No token provided for request:', req.path);
    return res.status(401).json({ msg: 'No token, authorization denied' });
  }

  // Verify token
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded.user; // Add user from payload to the request object
    console.log('Token verified for user:', req.user.id);
    next(); // Move to the next piece of middleware
  } catch (err) {
    console.log('Token verification failed:', err.message);
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ msg: 'Token expired, please login again' });
    } else if (err.name === 'JsonWebTokenError') {
      return res.status(401).json({ msg: 'Invalid token' });
    } else {
      return res.status(401).json({ msg: 'Token is not valid' });
    }
  }
};