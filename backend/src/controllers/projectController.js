const { v4: uuidv4 } = require('uuid');
const { supabaseAdmin } = require('../../config/supabase');
const { analyzeRequirements, refineScope } = require('../services/aiService');
const { generateScopePDF } = require('../services/pdfService');
const logger = require('../../config/logger');

// ── Create Project & Trigger Analysis ──────────────────────────
exports.createProject = async (req, res) => {
  const { title, raw_requirement } = req.body;

  // 1. Insert project record
  const { data: project, error: projErr } = await supabaseAdmin
    .from('projects')
    .insert({ title: title.trim(), raw_requirement: raw_requirement.trim(), status: 'analyzing' })
    .select()
    .single();

  if (projErr) {
    logger.error('Error creating project', projErr);
    return res.status(500).json({ error: 'Failed to create project.' });
  }

  // 2. Analyze asynchronously (respond immediately, process in background)
  res.status(202).json({
    message: 'Project created. Analysis in progress.',
    project_id: project.id,
    status: 'analyzing',
  });

  // 3. Run AI analysis in background
  try {
    const { parsed, rawText } = await analyzeRequirements(raw_requirement, title);

    const { error: scopeErr } = await supabaseAdmin.from('scopes').insert({
      project_id: project.id,
      summary: parsed.summary,
      complexity: parsed.complexity,
      estimated_weeks: parsed.estimated_weeks,
      team_size_min: parsed.team_size_min,
      team_size_max: parsed.team_size_max,
      features: parsed.features,
      modules: parsed.modules,
      tech_recommendations: parsed.tech_recommendations,
      risks: parsed.risks,
      milestones: parsed.milestones,
      raw_ai_response: rawText,
    });

    if (scopeErr) throw scopeErr;

    await supabaseAdmin.from('projects')
      .update({ status: 'completed' })
      .eq('id', project.id);

    logger.info(`Analysis complete for project ${project.id}`);
  } catch (err) {
    logger.error(`Analysis failed for project ${project.id}`, err);
    await supabaseAdmin.from('projects')
      .update({ status: 'failed' })
      .eq('id', project.id);
  }
};

// ── Get All Projects ────────────────────────────────────────────
exports.getAllProjects = async (req, res) => {
  const { page = 1, limit = 10, status } = req.query;
  const offset = (Number(page) - 1) * Number(limit);

  let query = supabaseAdmin
    .from('projects')
    .select('id, title, status, created_at, updated_at', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(offset, offset + Number(limit) - 1);

  if (status) query = query.eq('status', status);

  const { data, error, count } = await query;
  if (error) return res.status(500).json({ error: 'Failed to fetch projects.' });

  res.json({
    projects: data,
    pagination: { total: count, page: Number(page), limit: Number(limit), pages: Math.ceil(count / limit) },
  });
};

// ── Get Single Project with Scope ──────────────────────────────
exports.getProject = async (req, res) => {
  const { id } = req.params;

  const { data: project, error: projErr } = await supabaseAdmin
    .from('projects')
    .select('*')
    .eq('id', id)
    .single();

  if (projErr || !project) return res.status(404).json({ error: 'Project not found.' });

  const { data: scope } = await supabaseAdmin
    .from('scopes')
    .select('*')
    .eq('project_id', id)
    .order('created_at', { ascending: false })
    .limit(1)
    .single();

  res.json({ project, scope: scope || null });
};

// ── Delete Project ─────────────────────────────────────────────
exports.deleteProject = async (req, res) => {
  const { id } = req.params;
  const { error } = await supabaseAdmin.from('projects').delete().eq('id', id);
  if (error) return res.status(500).json({ error: 'Failed to delete project.' });
  res.json({ message: 'Project deleted successfully.' });
};

// ── Refine Scope ───────────────────────────────────────────────
exports.refineProjectScope = async (req, res) => {
  const { id } = req.params;
  const { feedback } = req.body;

  // Fetch latest scope
  const { data: existingScope, error: scopeErr } = await supabaseAdmin
    .from('scopes')
    .select('*')
    .eq('project_id', id)
    .order('created_at', { ascending: false })
    .limit(1)
    .single();

  if (scopeErr || !existingScope) {
    return res.status(404).json({ error: 'No scope found for this project.' });
  }

  const currentScope = {
    summary: existingScope.summary,
    complexity: existingScope.complexity,
    estimated_weeks: existingScope.estimated_weeks,
    team_size_min: existingScope.team_size_min,
    team_size_max: existingScope.team_size_max,
    features: existingScope.features,
    modules: existingScope.modules,
    tech_recommendations: existingScope.tech_recommendations,
    risks: existingScope.risks,
    milestones: existingScope.milestones,
  };

  const { parsed, rawText } = await refineScope(currentScope, feedback);

  const { data: newScope, error: insertErr } = await supabaseAdmin
    .from('scopes')
    .insert({
      project_id: id,
      ...parsed,
      raw_ai_response: rawText,
    })
    .select()
    .single();

  if (insertErr) return res.status(500).json({ error: 'Failed to save refined scope.' });

  res.json({ message: 'Scope refined successfully.', scope: newScope });
};

// ── Export PDF ─────────────────────────────────────────────────
exports.exportPDF = async (req, res) => {
  const { id } = req.params;

  const { data: project } = await supabaseAdmin
    .from('projects')
    .select('*')
    .eq('id', id)
    .single();

  if (!project) return res.status(404).json({ error: 'Project not found.' });

  const { data: scope } = await supabaseAdmin
    .from('scopes')
    .select('*')
    .eq('project_id', id)
    .order('created_at', { ascending: false })
    .limit(1)
    .single();

  if (!scope) return res.status(404).json({ error: 'No scope found. Run analysis first.' });

  const scopeData = {
    summary: scope.summary,
    complexity: scope.complexity,
    estimated_weeks: scope.estimated_weeks,
    team_size_min: scope.team_size_min,
    team_size_max: scope.team_size_max,
    features: scope.features,
    modules: scope.modules,
    tech_recommendations: scope.tech_recommendations,
    risks: scope.risks,
    milestones: scope.milestones,
    implementation_notes: scope.implementation_notes,
  };

  const pdfBuffer = await generateScopePDF(project, scopeData);

  const filename = `scope-${project.title.replace(/\s+/g, '-').toLowerCase()}-${Date.now()}.pdf`;

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Content-Length', pdfBuffer.length);
  res.send(pdfBuffer);
};

// ── Get Analysis Status ────────────────────────────────────────
exports.getAnalysisStatus = async (req, res) => {
  const { id } = req.params;
  const { data: project } = await supabaseAdmin
    .from('projects')
    .select('id, status, updated_at')
    .eq('id', id)
    .single();

  if (!project) return res.status(404).json({ error: 'Project not found.' });
  res.json({ project_id: project.id, status: project.status, updated_at: project.updated_at });
};
