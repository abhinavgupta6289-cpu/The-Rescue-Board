/* =====================================================================
   The Rescue Board India — Backend API
   ---------------------------------------------------------------------
   Small Express server that stores signup/account info (NGOs and
   volunteers) in MongoDB. The frontend (rescue-board.html) talks to
   this server over HTTP — it never touches the database directly.

   Run locally:
     1. cp .env.example .env   and fill in your real MONGODB_URI
     2. npm install
     3. npm start
     Server listens on http://localhost:4000 by default.

   Deploy (e.g. Render, Railway, Fly.io, a VPS, etc.):
     - Push this folder to its own repo (or deploy folder).
     - Set MONGODB_URI, PORT, ALLOWED_ORIGINS as environment variables
       in the hosting provider's dashboard — do NOT put them in code.
     - Point the frontend's API_BASE_URL at the deployed URL.
   ===================================================================== */

require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');

const app = express();
const PORT = process.env.PORT || 4000;
const MONGODB_URI = process.env.MONGODB_URI;
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || '*').split(',').map(s => s.trim());

if (!MONGODB_URI) {
  console.error('Missing MONGODB_URI environment variable. Copy .env.example to .env and fill it in.');
  process.exit(1);
}

app.use(express.json({ limit: '1mb' }));
app.use(cors({
  origin: ALLOWED_ORIGINS.includes('*') ? true : ALLOWED_ORIGINS
}));

/* ---------------------------- DB CONNECTION --------------------------- */
mongoose.connect(MONGODB_URI)
  .then(() => console.log('Connected to MongoDB'))
  .catch(err => {
    console.error('Failed to connect to MongoDB:', err.message);
    process.exit(1);
  });

/* ------------------------------- SCHEMA -------------------------------- */
const userSchema = new mongoose.Schema({
  role: { type: String, enum: ['volunteer', 'ngo'], required: true },
  name: { type: String, required: true, trim: true },
  orgName: { type: String, default: '', trim: true },
  city: { type: String, default: '', trim: true },
  phone: { type: String, default: '', trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  lat: { type: Number, default: null },
  lng: { type: Number, default: null },
}, { timestamps: true });

const User = mongoose.model('User', userSchema);

// Fields safe to send back to the browser — passwordHash is never included.
function toPublicUser(u) {
  return {
    id: u._id.toString(),
    role: u.role,
    name: u.name,
    orgName: u.orgName,
    city: u.city,
    phone: u.phone,
    email: u.email,
    lat: u.lat,
    lng: u.lng,
    createdAt: u.createdAt,
  };
}

/* -------------------------------- ROUTES ------------------------------- */
app.get('/api/health', (req, res) => res.json({ ok: true }));

// Create an account (NGO or volunteer)
app.post('/api/auth/signup', async (req, res) => {
  try {
    const { role, name, orgName, city, phone, email, password, lat, lng } = req.body || {};

    if (!role || !['volunteer', 'ngo'].includes(role)) {
      return res.status(400).json({ ok: false, error: 'Invalid role.' });
    }
    if (!name || !email || !password) {
      return res.status(400).json({ ok: false, error: 'Name, email, and password are required.' });
    }
    if (role === 'ngo' && !orgName) {
      return res.status(400).json({ ok: false, error: 'Organization name is required for NGO accounts.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ ok: false, error: 'Password must be at least 6 characters.' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ ok: false, error: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      role,
      name: String(name).trim(),
      orgName: role === 'ngo' ? String(orgName).trim() : '',
      city: city ? String(city).trim() : '',
      phone: phone ? String(phone).trim() : '',
      email: normalizedEmail,
      passwordHash,
      lat: typeof lat === 'number' ? lat : null,
      lng: typeof lng === 'number' ? lng : null,
    });

    return res.status(201).json({ ok: true, user: toPublicUser(user) });
  } catch (err) {
    console.error('signup error:', err);
    return res.status(500).json({ ok: false, error: 'Something went wrong creating your account. Please try again.' });
  }
});

// Log in with email + password
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ ok: false, error: 'Email and password are required.' });
    }
    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(404).json({ ok: false, error: 'No account with that email yet.' });
    }
    const matches = await bcrypt.compare(password, user.passwordHash);
    if (!matches) {
      return res.status(401).json({ ok: false, error: 'Incorrect password.' });
    }
    return res.json({ ok: true, user: toPublicUser(user) });
  } catch (err) {
    console.error('login error:', err);
    return res.status(500).json({ ok: false, error: 'Something went wrong logging you in. Please try again.' });
  }
});

// List users (used for "nearby volunteers" — never includes password data)
app.get('/api/users', async (req, res) => {
  try {
    const users = await User.find({}).sort({ createdAt: -1 }).limit(500);
    return res.json({ ok: true, users: users.map(toPublicUser) });
  } catch (err) {
    console.error('list users error:', err);
    return res.status(500).json({ ok: false, error: 'Could not load users.' });
  }
});

// Fetch a single user by id (used to resume a saved session)
app.get('/api/users/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ ok: false, error: 'User not found.' });
    return res.json({ ok: true, user: toPublicUser(user) });
  } catch (err) {
    return res.status(404).json({ ok: false, error: 'User not found.' });
  }
});

app.listen(PORT, () => console.log(`Rescue Board API listening on port ${PORT}`));
