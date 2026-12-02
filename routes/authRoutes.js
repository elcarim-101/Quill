import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pool from '../db.js';

const router = express.Router();

const generateToken = (studentId) => {
  return jwt.sign({ studentId }, process.env.JWT_SECRET, { expiresIn: '7d' });
};

// POST /api/auth/register (FR-01)
router.post('/register', async (req, res) => {
  const { email, password, displayName } = req.body;
  if (!email || !password || !displayName) {
    return res.status(400).json({ message: 'Email, password, and display name are required.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const existing = await client.query('SELECT student_id FROM students WHERE email = $1', [email.toLowerCase()]);
    if (existing.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'An account with this email already exists.' });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const studentRes = await client.query(
      'INSERT INTO students (email, password_hash) VALUES ($1, $2) RETURNING student_id, email',
      [email.toLowerCase(), passwordHash]
    );
    const student = studentRes.rows[0];

    const profileRes = await client.query(
      'INSERT INTO profiles (student_id, display_name) VALUES ($1, $2) RETURNING *',
      [student.student_id, displayName.trim()]
    );

    await client.query('COMMIT');
    res.status(201).json({
      token: generateToken(student.student_id),
      student: { ...student, profile: profileRes.rows[0] }
    });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ message: 'Registration failed.' });
  } finally {
    client.release();
  }
});

// POST /api/auth/login (FR-02)
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  try {
    const result = await pool.query('SELECT * FROM students WHERE email = $1', [email.toLowerCase()]);
    if (result.rows.length === 0) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const student = result.rows[0];
    const isMatch = await bcrypt.compare(password, student.password_hash);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const profileRes = await pool.query('SELECT * FROM profiles WHERE student_id = $1', [student.student_id]);
    res.json({
      token: generateToken(student.student_id),
      student: { student_id: student.student_id, email: student.email, profile: profileRes.rows[0] }
    });
  } catch (err) {
    res.status(500).json({ message: 'Sign-in failed.' });
  }
});

export default router;
