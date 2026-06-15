const express = require('express');
const router = express.Router();
const { body, param, query } = require('express-validator');
const validate = require('../middleware/validate');
const {
  createProject,
  getAllProjects,
  getProject,
  deleteProject,
  refineProjectScope,
  exportPDF,
  getAnalysisStatus,
} = require('../controllers/projectController');

// ── Validation rules ───────────────────────────────────────────
const projectCreateRules = [
  body('title')
    .trim()
    .notEmpty().withMessage('Project title is required.')
    .isLength({ min: 3, max: 200 }).withMessage('Title must be 3–200 characters.'),
  body('raw_requirement')
    .trim()
    .notEmpty().withMessage('Requirement text is required.')
    .isLength({ min: 20, max: 10000 }).withMessage('Requirement must be 20–10,000 characters.'),
];

const uuidParam = [
  param('id').isUUID().withMessage('Invalid project ID.'),
];

const refineRules = [
  ...uuidParam,
  body('feedback')
    .trim()
    .notEmpty().withMessage('Feedback is required.')
    .isLength({ min: 10, max: 2000 }).withMessage('Feedback must be 10–2,000 characters.'),
];

// ── Routes ─────────────────────────────────────────────────────

// POST   /api/projects          — create & analyze
router.post('/', projectCreateRules, validate, createProject);

// GET    /api/projects          — list with pagination & status filter
router.get('/', getAllProjects);

// GET    /api/projects/:id      — get project + latest scope
router.get('/:id', uuidParam, validate, getProject);

// DELETE /api/projects/:id      — delete project + cascade
router.delete('/:id', uuidParam, validate, deleteProject);

// GET    /api/projects/:id/status — poll analysis status
router.get('/:id/status', uuidParam, validate, getAnalysisStatus);

// POST   /api/projects/:id/refine — refine scope with feedback
router.post('/:id/refine', refineRules, validate, refineProjectScope);

// GET    /api/projects/:id/export — download PDF report
router.get('/:id/export', uuidParam, validate, exportPDF);

module.exports = router;
