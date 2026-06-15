const PDFDocument = require('pdfkit');

const BRAND = {
  purple: '#6B21A8',
  lightPurple: '#EDE9FE',
  dark: '#1E1B2E',
  gray: '#6B7280',
  lightGray: '#F3F4F6',
  white: '#FFFFFF',
  red: '#DC2626',
  yellow: '#D97706',
  green: '#16A34A',
};

const severityColor = (s) =>
  ({ High: BRAND.red, Medium: BRAND.yellow, Low: BRAND.green }[s] || BRAND.gray);

const priorityColor = (p) =>
  ({ 'Must Have': BRAND.red, 'Should Have': BRAND.yellow, 'Nice to Have': BRAND.green }[p] || BRAND.gray);

/**
 * Generate a PDF buffer for a project scope report.
 * @param {Object} project  - { title, raw_requirement, created_at }
 * @param {Object} scope    - Parsed scope object from AI
 * @returns {Promise<Buffer>}
 */
function generateScopePDF(project, scope) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    const doc = new PDFDocument({ margin: 50, size: 'A4', autoFirstPage: true });

    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageWidth = doc.page.width - 100; // account for margins

    // ── Header Banner ──────────────────────────────────────────
    doc.rect(0, 0, doc.page.width, 90).fill(BRAND.purple);
    doc.fillColor(BRAND.white)
      .fontSize(22).font('Helvetica-Bold')
      .text('Project Scope Report', 50, 28);
    doc.fontSize(11).font('Helvetica')
      .text('AI Requirement Analysis & Scope Generator', 50, 56);

    doc.moveDown(3);

    // ── Project Title ──────────────────────────────────────────
    doc.fillColor(BRAND.dark).fontSize(18).font('Helvetica-Bold')
      .text(project.title || 'Untitled Project', 50, 110);
    doc.fontSize(9).font('Helvetica').fillColor(BRAND.gray)
      .text(`Generated: ${new Date(project.created_at).toLocaleDateString('en-US', { dateStyle: 'long' })}`, 50, 135);

    doc.moveTo(50, 155).lineTo(50 + pageWidth, 155).strokeColor(BRAND.lightPurple).lineWidth(2).stroke();
    doc.moveDown(1);

    // ── Summary ────────────────────────────────────────────────
    sectionHeader(doc, 'Executive Summary');
    doc.fontSize(10).font('Helvetica').fillColor(BRAND.dark)
      .text(scope.summary || 'No summary available.', { width: pageWidth, align: 'justify' });

    // ── Key Metrics ────────────────────────────────────────────
    doc.moveDown(1.5);
    sectionHeader(doc, 'Key Metrics');
    const metrics = [
      ['Complexity', scope.complexity || '—'],
      ['Estimated Duration', `${scope.estimated_weeks || '?'} weeks`],
      ['Team Size', `${scope.team_size_min || 1}–${scope.team_size_max || 5} members`],
      ['Total Features', String((scope.features || []).length)],
      ['Modules', String((scope.modules || []).length)],
    ];
    metricGrid(doc, metrics, pageWidth);

    // ── Features ───────────────────────────────────────────────
    doc.addPage();
    sectionHeader(doc, 'Feature Breakdown');
    (scope.features || []).forEach((f, i) => {
      checkPageBreak(doc, 80);
      doc.moveDown(0.4);
      // Feature row
      doc.rect(50, doc.y, pageWidth, 58).fill(i % 2 === 0 ? BRAND.lightGray : BRAND.white).stroke(BRAND.lightGray);
      const fy = doc.y + 6;
      // ID badge
      doc.roundedRect(54, fy, 36, 16, 3).fill(BRAND.purple);
      doc.fillColor(BRAND.white).fontSize(8).font('Helvetica-Bold').text(f.id, 56, fy + 4, { width: 32, align: 'center' });
      // Name
      doc.fillColor(BRAND.dark).fontSize(10).font('Helvetica-Bold').text(f.name, 98, fy, { width: 260 });
      // Priority badge
      doc.roundedRect(370, fy, 80, 14, 3).fill(priorityColor(f.priority));
      doc.fillColor(BRAND.white).fontSize(7).font('Helvetica').text(f.priority || '', 372, fy + 3, { width: 76, align: 'center' });
      // Complexity
      doc.fillColor(BRAND.gray).fontSize(8).text(`Complexity: ${f.complexity || '—'}   Module: ${f.module || '—'}`, 98, fy + 18, { width: pageWidth - 55 });
      // Description
      doc.fillColor(BRAND.dark).fontSize(9).text(f.description || '', 98, fy + 32, { width: pageWidth - 55 });
      doc.y = fy + 60;
    });

    // ── Modules ────────────────────────────────────────────────
    doc.addPage();
    sectionHeader(doc, 'Module Architecture');
    (scope.modules || []).forEach((m) => {
      checkPageBreak(doc, 90);
      doc.moveDown(0.5);
      doc.rect(50, doc.y, pageWidth, 14).fill(BRAND.purple);
      doc.fillColor(BRAND.white).fontSize(10).font('Helvetica-Bold')
        .text(m.name, 56, doc.y + 2, { width: pageWidth - 12 });
      doc.moveDown(0.9);
      doc.fillColor(BRAND.dark).fontSize(9).font('Helvetica')
        .text(m.description || '', { width: pageWidth });
      if (m.tech_stack?.length) {
        doc.moveDown(0.3).fillColor(BRAND.gray).fontSize(8)
          .text(`Tech: ${m.tech_stack.join(', ')}`);
      }
      if (m.features?.length) {
        doc.moveDown(0.2).fillColor(BRAND.purple).fontSize(8)
          .text(`Features: ${m.features.join(', ')}`);
      }
    });

    // ── Tech Recommendations ───────────────────────────────────
    doc.addPage();
    sectionHeader(doc, 'Technology Recommendations');
    const tech = scope.tech_recommendations || {};
    Object.entries(tech).forEach(([layer, value]) => {
      checkPageBreak(doc, 40);
      doc.moveDown(0.4);
      doc.fillColor(BRAND.purple).fontSize(10).font('Helvetica-Bold')
        .text(capitalize(layer.replace('_', ' ')), 50, doc.y, { continued: true });
      doc.fillColor(BRAND.dark).font('Helvetica').fontSize(9)
        .text(`  — ${value}`, { width: pageWidth });
    });

    // ── Risks ──────────────────────────────────────────────────
    doc.moveDown(1.5);
    sectionHeader(doc, 'Risk Assessment');
    (scope.risks || []).forEach((r) => {
      checkPageBreak(doc, 70);
      doc.moveDown(0.5);
      const color = severityColor(r.severity);
      doc.rect(50, doc.y, 4, 50).fill(color);
      doc.fillColor(BRAND.dark).fontSize(10).font('Helvetica-Bold')
        .text(`${r.title}  `, 60, doc.y, { continued: true });
      doc.fillColor(color).fontSize(8).font('Helvetica').text(`[${r.severity}]`);
      doc.fillColor(BRAND.dark).fontSize(9).text(r.description || '', 60, doc.y, { width: pageWidth - 15 });
      if (r.mitigation) {
        doc.fillColor(BRAND.gray).fontSize(8).text(`↳ Mitigation: ${r.mitigation}`, 60, doc.y, { width: pageWidth - 15 });
      }
    });

    // ── Milestones ─────────────────────────────────────────────
    doc.addPage();
    sectionHeader(doc, 'Project Milestones');
    (scope.milestones || []).forEach((m, i) => {
      checkPageBreak(doc, 60);
      doc.moveDown(0.5);
      doc.circle(58, doc.y + 7, 10).fill(BRAND.purple);
      doc.fillColor(BRAND.white).fontSize(8).font('Helvetica-Bold')
        .text(`W${m.week}`, 50, doc.y + 3, { width: 16, align: 'center' });
      doc.fillColor(BRAND.dark).fontSize(10).font('Helvetica-Bold')
        .text(m.title, 76, doc.y - 10);
      (m.deliverables || []).forEach((d) => {
        doc.fillColor(BRAND.gray).fontSize(9).font('Helvetica').text(`  • ${d}`, 76, doc.y, { width: pageWidth - 30 });
      });
    });

    // ── Implementation Notes ───────────────────────────────────
    if (scope.implementation_notes) {
      doc.addPage();
      sectionHeader(doc, 'Implementation Notes');
      doc.fillColor(BRAND.dark).fontSize(10).font('Helvetica')
        .text(scope.implementation_notes, { width: pageWidth, align: 'justify' });
    }

    // ── Footer on last page ───────────────────────────────────
    doc.moveDown(3);
    doc.moveTo(50, doc.y).lineTo(50 + pageWidth, doc.y).strokeColor(BRAND.lightPurple).stroke();
    doc.moveDown(0.5);
    doc.fillColor(BRAND.gray).fontSize(8)
      .text('Confidential — Generated by Infospark AI Scope Analyzer', { align: 'center', width: pageWidth });

    doc.end();
  });
}

// ── Helpers ─────────────────────────────────────────────────

function sectionHeader(doc, title) {
  doc.moveDown(0.5);
  doc.fillColor(BRAND.purple).fontSize(13).font('Helvetica-Bold').text(title);
  doc.moveTo(50, doc.y + 2).lineTo(50 + doc.page.width - 100, doc.y + 2)
    .strokeColor(BRAND.lightPurple).lineWidth(1).stroke();
  doc.moveDown(0.6);
}

function metricGrid(doc, metrics, pageWidth) {
  const colW = (pageWidth - 10) / metrics.length;
  const startX = 50;
  const startY = doc.y;
  metrics.forEach(([label, value], i) => {
    const x = startX + i * colW;
    doc.rect(x, startY, colW - 5, 50).fill(BRAND.lightGray);
    doc.fillColor(BRAND.gray).fontSize(8).font('Helvetica').text(label, x + 6, startY + 6, { width: colW - 12 });
    doc.fillColor(BRAND.purple).fontSize(14).font('Helvetica-Bold').text(value, x + 6, startY + 22, { width: colW - 12 });
  });
  doc.y = startY + 58;
}

function checkPageBreak(doc, needed = 60) {
  if (doc.y + needed > doc.page.height - 60) doc.addPage();
}

function capitalize(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

module.exports = { generateScopePDF };
