import express from 'express';
import pool from '../db.js';
import { protect } from '../middleware/authMiddleware.js';
import { upload } from '../middleware/uploadMiddleware.js';

const router = express.Router();

// GET /api/profile
router.get('/', protect, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT s.student_id, s.email, p.profile_id, p.display_name, p.avatar_uri 
       FROM students s JOIN profiles p ON s.student_id = p.student_id 
       WHERE s.student_id = $1`,
      [req.studentId]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ message: 'Could not load profile.' });
  }
});

// PUT /api/profile (FR-03: Edit display name & optional avatar)
router.put('/', protect, upload.single('avatar'), async (req, res) => {
  const { displayName } = req.body;
  const avatarUri = req.file ? `/uploads/${req.file.filename}` : undefined;

  try {
    const current = await pool.query('SELECT * FROM profiles WHERE student_id = $1', [req.studentId]);
    if (current.rows.length === 0) {
      return res.status(404).json({ message: 'Profile not found.' });
    }

    const updatedName = displayName?.trim() || current.rows[0].display_name;
    const updatedAvatar = avatarUri !== undefined ? avatarUri : current.rows[0].avatar_uri;

    const updated = await pool.query(
      `UPDATE profiles SET display_name = $1, avatar_uri = $2, updated_at = CURRENT_TIMESTAMP 
       WHERE student_id = $3 RETURNING *`,
      [updatedName, updatedAvatar, req.studentId]
    );

    res.json(updated.rows[0]);
  } catch (err) {
    res.status(500).json({ message: 'Failed to update profile.' });
  }
});

export default router;
