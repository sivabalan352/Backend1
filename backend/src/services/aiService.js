const Anthropic = require('@anthropic/sdk');
const logger = require('../config/logger');

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

/**
 * Analyze raw client requirements and return a structured project scope.
 * @param {string} rawRequirement - The unstructured client requirement text
 * @param {string} projectTitle   - Optional project title for context
 * @returns {Promise<Object>}     - Parsed scope object
 */
async function analyzeRequirements(rawRequirement, projectTitle = '') {
  const systemPrompt = `You are an expert software business analyst and solution architect at a software services company.
Your job is to convert raw, vague client requirement descriptions into structured, professional software project scopes.

You MUST respond with ONLY a valid JSON object — no markdown, no explanation, no preamble.

The JSON must follow this exact schema:
{
  "summary": "2-3 sentence executive summary of the project",
  "complexity": "Low | Medium | High | Very High",
  "estimated_weeks": <integer>,
  "team_size_min": <integer>,
  "team_size_max": <integer>,
  "features": [
    {
      "id": "F001",
      "name": "Feature name",
      "description": "What it does and why it matters",
      "priority": "Must Have | Should Have | Nice to Have",
      "module": "Module name this belongs to",
      "complexity": "Low | Medium | High"
    }
  ],
  "modules": [
    {
      "name": "Module name",
      "description": "Module purpose and responsibility",
      "features": ["F001", "F002"],
      "tech_stack": ["React", "Node.js"]
    }
  ],
  "tech_recommendations": {
    "frontend": "Technology + brief reason",
    "backend": "Technology + brief reason",
    "database": "Technology + brief reason",
    "ai_layer": "Technology + brief reason",
    "devops": "Technology + brief reason"
  },
  "risks": [
    {
      "title": "Risk title",
      "description": "What could go wrong and impact",
      "severity": "Low | Medium | High",
      "mitigation": "How to mitigate"
    }
  ],
  "milestones": [
    {
      "week": 2,
      "title": "Milestone title",
      "deliverables": ["Deliverable 1", "Deliverable 2"]
    }
  ],
  "implementation_notes": "Any special architectural or implementation advice"
}`;

  const userMessage = `Analyze the following client requirement and produce a complete structured project scope.

Project Title: ${projectTitle || 'Untitled Project'}

Raw Requirement:
"""
${rawRequirement}
"""

Return only the JSON object.`;

  logger.debug('Sending requirement to Claude for analysis...');

  const response = await anthropic.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 4000,
    system: systemPrompt,
    messages: [{ role: 'user', content: userMessage }],
  });

  const rawText = response.content[0]?.text || '';
  logger.debug('Received Claude response, parsing JSON...');

  // Strip any accidental markdown fences
  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err) {
    logger.error('Failed to parse Claude JSON response', { rawText, err });
    throw new Error('AI returned malformed JSON. Please try again.');
  }

  return { parsed, rawText };
}

/**
 * Refine an existing scope based on additional user feedback.
 * @param {Object} existingScope - The current scope object
 * @param {string} feedback      - User's refinement instructions
 * @returns {Promise<Object>}
 */
async function refineScope(existingScope, feedback) {
  const systemPrompt = `You are an expert software business analyst.
You will receive an existing project scope as JSON and user feedback requesting changes.
Apply the feedback and return the updated scope as ONLY valid JSON using the same schema.
Do not add markdown, preamble, or explanation.`;

  const userMessage = `Existing scope:
${JSON.stringify(existingScope, null, 2)}

User feedback / requested changes:
"""
${feedback}
"""

Return the updated scope JSON only.`;

  const response = await anthropic.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 4000,
    system: systemPrompt,
    messages: [{ role: 'user', content: userMessage }],
  });

  const rawText = response.content[0]?.text || '';
  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  try {
    return { parsed: JSON.parse(cleaned), rawText };
  } catch (err) {
    throw new Error('AI returned malformed JSON during refinement. Please try again.');
  }
}

module.exports = { analyzeRequirements, refineScope };
