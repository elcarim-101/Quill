import express from 'express';
import pool from '../db.js';
import { protect } from '../middleware/authMiddleware.js';
import { upload } from '../middleware/uploadMiddleware.js';

const router = express.Router();

// GET /api/materials (FR-06)
router.get('/', protect, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM materials WHERE student_id = $1 ORDER BY created_at DESC',
      [req.studentId]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Failed to load materials.' });
  }
});

// POST /api/materials (FR-04, FR-05)
router.post('/', protect, upload.single('file'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: 'Please select a supported file to upload.' });
  }

  const title = req.body.title?.trim() || req.file.originalname;
  const fileUri = `/uploads/${req.file.filename}`;

  try {
    const result = await pool.query(
      `INSERT INTO materials (student_id, title, file_uri, mime_type, file_size) 
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [req.studentId, title, fileUri, req.file.mimetype, req.file.size]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ message: 'Failed to save material.' });
  }
});

export default router;
