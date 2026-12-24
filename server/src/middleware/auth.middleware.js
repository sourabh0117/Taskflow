import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { User } from '../models/user.model.js';
import { HttpError } from '../utils/http-error.js';
import { COOKIE_NAME, verifyToken } from '../utils/session.js';

const unauthorized = () => new HttpError(401, 'Authentication required');

/** Sets req.user, or responds 401. */
export async function requireAuth(req, res, next) {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) throw unauthorized();

  let payload;
  try {
    payload = verifyToken(token, req.app.locals.auth);
  } catch (error) {
    // Only token problems are 401; anything else is a real server error.
    // jsonwebtoken lets the SyntaxError from a non-JSON payload through unwrapped.
    if (error instanceof jwt.JsonWebTokenError || error instanceof SyntaxError) throw unauthorized();
    throw error;
  }

  if (!mongoose.isValidObjectId(payload.sub)) throw unauthorized();

  // The account may have been deleted after the token was issued.
  const user = await User.findById(payload.sub);
  if (!user) throw unauthorized();

  req.user = user;
  next();
}
