import bcrypt from 'bcryptjs';
import { User } from '../models/user.model.js';
import { HttpError } from '../utils/http-error.js';
import { endSession, startSession } from '../utils/session.js';

const SALT_ROUNDS = 12;
// Compared against when the email is unknown, so both failures take similar time.
const DUMMY_HASH = bcrypt.hashSync('no-such-user', SALT_ROUNDS);

const emailTaken = () =>
  new HttpError(409, 'An account with this email already exists', {
    email: 'This email is already registered',
  });

export async function register(req, res) {
  const { name, email, password } = req.body;

  if (await User.exists({ email })) throw emailTaken();

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  let user;
  try {
    user = await User.create({ name, email, passwordHash });
  } catch (error) {
    // Two simultaneous requests can both pass the check above; the index decides.
    if (error.code === 11000) throw emailTaken();
    throw error;
  }

  startSession(res, user._id, req.app.locals.auth);
  res.status(201).json({ success: true, user });
}

export async function login(req, res) {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+passwordHash');
  const matches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);

  // One message for both cases, so accounts cannot be enumerated here.
  if (!user || !matches) throw new HttpError(401, 'Invalid email or password');

  startSession(res, user._id, req.app.locals.auth);
  res.json({ success: true, user });
}

export function logout(req, res) {
  endSession(res, req.app.locals.auth);
  res.json({ success: true });
}

export function getCurrentUser(req, res) {
  res.json({ success: true, user: req.user });
}
