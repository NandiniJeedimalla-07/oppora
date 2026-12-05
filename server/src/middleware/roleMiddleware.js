export const requireAdmin = (req, res, next) => {
  if (req.user && req.user.role === 'ADMIN') {
    return next();
  }
  return res.status(403).json({ message: 'Access denied: Admin role required' });
};

export const requireStudent = (req, res, next) => {
  if (req.user && req.user.role === 'STUDENT') {
    return next();
  }
  return res.status(403).json({ message: 'Access denied: Student role required' });
};
