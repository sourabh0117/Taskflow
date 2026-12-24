import jwt from 'jsonwebtoken';

export const COOKIE_NAME = 'taskflow_token';
const ALGORITHM = 'HS256';

// The same attributes must be used to set and to clear the cookie.
const cookieOptions = ({ secureCookie }) => ({
  httpOnly: true, // not readable from JavaScript, which limits XSS damage
  secure: secureCookie, // HTTPS only in production
  sameSite: 'lax', // not sent on cross-site POSTs (CSRF protection)
  path: '/',
});

export function startSession(res, userId, config) {
  const token = jwt.sign({}, config.jwtSecret, {
    algorithm: ALGORITHM,
    subject: String(userId),
    expiresIn: config.ttlSeconds,
  });

  res.cookie(COOKIE_NAME, token, { ...cookieOptions(config), maxAge: config.ttlSeconds * 1000 });
}

export function endSession(res, config) {
  res.clearCookie(COOKIE_NAME, cookieOptions(config));
}

/** Throws a JsonWebTokenError (or subclass) if the token is not acceptable. */
export function verifyToken(token, { jwtSecret }) {
  return jwt.verify(token, jwtSecret, { algorithms: [ALGORITHM] });
}
