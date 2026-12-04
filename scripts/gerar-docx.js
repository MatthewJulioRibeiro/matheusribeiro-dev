// Gera o CV em Word (.docx) a partir de public/data/cv-data.json.
// Uso: npm run cv:docx -- [en|pt] [arquivo-saida]
// Padrão: en, salvo em ~/Downloads/CV_Matheus_Ribeiro_<LANG>.docx
// Layout de uma coluna (amigável a ATS e a agências que reformatam o CV).
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Document, Packer, Paragraph, TextRun, ExternalHyperlink, AlignmentType, LevelFormat,
  BorderStyle, TabStopType } = require('docx');

const lang = (process.argv[2] || 'en').toLowerCase();
if (!['en', 'pt'].includes(lang)) { console.error('idioma deve ser en ou pt'); process.exit(1); }
const saida = process.argv[3] ||
  path.join(os.homedir(), 'Downloads', `CV_Matheus_Ribeiro_${lang.toUpperCase()}.docx`);

const cv = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'public', 'data', 'cv-data.json'), 'utf8'));
const d = cv[lang], common = cv.common, prof = d.profile;

const L = {
  en: { summary: 'Summary', exp: 'Professional Experience', skills: 'Technical Skills', projects: 'Key Projects',
        edu: 'Education', langs: 'Languages', present: 'Present',
        langNames: { 'Português': 'Portuguese', 'English': 'English', 'Español': 'Spanish' } },
  pt: { summary: 'Resumo', exp: 'Experiência Profissional', skills: 'Competências Técnicas', projects: 'Projetos em Destaque',
        edu: 'Formação', langs: 'Idiomas', present: 'Presente',
        langNames: { 'Português': 'Português', 'English': 'Inglês', 'Español': 'Espanhol' } },
}[lang];
const nivelPt = { Native: 'Nativo', Intermediate: 'Intermediário', Basic: 'Básico', Advanced: 'Avançado', Fluent: 'Fluente' };

const FONT = 'Calibri', DARK = '111827', ACCENT = 'B0182F', MUTED = '6B7280';
const W = 11906 - 2 * 1080; // largura útil do A4 com margens de 0,75"

const t = (text, o = {}) => new TextRun({ text, font: FONT, ...o });
const p = (children, o = {}) => new Paragraph({ children, ...o });
const semProto = (u) => u.replace(/^https?:\/\/(www\.)?/, '').replace(/[?#].*$/, '').replace(/\/$/, '');
const link = (url, label = semProto(url)) => new ExternalHyperlink({ link: url, children: [t(label, { color: ACCENT, size: 20 })] });
const traco = (s) => s.replace(/\s+-\s+/g, ' – ');
const sep = () => t('  •  ', { size: 20, color: MUTED });
const direita = { tabStops: [{ type: TabStopType.RIGHT, position: W }] };

const secao = (titulo) => p([t(titulo.toUpperCase(), { bold: true, size: 22, color: MUTED, characterSpacing: 20 })], {
  spacing: { before: 280, after: 120 }, keepNext: true,
  border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: 'D1D5DB', space: 2 } } });

const emprego = (j) => {
  const itens = Array.isArray(j.description) ? j.description : [j.description];
  const corpo = itens.length > 1
    ? itens.map(b => p([t(b, { size: 21 })], { numbering: { reference: 'b', level: 0 }, spacing: { after: 40 } }))
    : [p([t(itens[0], { size: 21 })], { spacing: { after: 40 } })];
  return [
    p([t(j.company, { bold: true, size: 24, color: DARK }), t('\t' + traco(j.period), { size: 20, color: MUTED })],
      { ...direita, spacing: { before: 180, after: 0 }, keepNext: true }),
    p([t(j.role, { size: 22, color: ACCENT })], { spacing: { after: 60 }, keepNext: true }),
    ...corpo,
  ];
};

const projeto = (pr) => {
  const links = [pr.demoUrl, pr.repoUrl].filter(Boolean);
  return [
    p([t(pr.title, { bold: true, size: 22, color: DARK })], { spacing: { before: 160, after: 20 }, keepNext: true }),
    p([t(pr.description, { size: 21 })], { spacing: { after: 20 }, keepNext: true }),
    p([t('Stack: ' + pr.tech.join(', '), { size: 19, color: MUTED })], { spacing: { after: 20 }, keepNext: links.length > 0 }),
    ...links.map(u => p([link(u)], { spacing: { after: 0 } })),
  ];
};

const contatos = [prof.location, prof.email, prof.phone].filter(Boolean);
const redes = [prof.linkedin, prof.github, 'https://matheusribeiro.dev.br'].filter(Boolean);

const children = [
  p([t(prof.name.toUpperCase(), { bold: true, size: 44, color: DARK })], { spacing: { after: 40 } }),
  p([t(prof.role, { bold: true, size: 26, color: ACCENT })], { spacing: { after: 80 } }),
  p([t(contatos.join('  •  '), { size: 20, color: MUTED })], { spacing: { after: 20 } }),
  p(redes.flatMap((u, i) => i ? [sep(), link(u)] : [link(u)]),
    { spacing: { after: 120 }, border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: DARK, space: 6 } } }),

  secao(L.summary),
  p([t(prof.summary, { size: 21 })], { alignment: AlignmentType.JUSTIFIED }),

  secao(L.exp),
  ...d.experience.flatMap(emprego),

  secao(L.skills),
  ...common.skills.map(s => p([
    t((lang === 'pt' ? s.category_pt || s.category : s.category) + ': ', { bold: true, size: 21, color: DARK }),
    t(s.items.join(', '), { size: 21 })], { spacing: { after: 60 } })),

  secao(L.projects),
  ...d.projects.flatMap(projeto),

  secao(L.edu),
  ...d.education.flatMap(e => [
    p([t(traco(e.institution), { bold: true, size: 22, color: DARK }), t('\t' + traco(e.period), { size: 20, color: MUTED })],
      { ...direita, spacing: { after: 20 } }),
    p([t(e.degree, { size: 21 })], { spacing: { after: 60 } }),
  ]),

  secao(L.langs),
  p(common.languages.flatMap((l, i) => [
    ...(i ? [sep()] : []),
    t((L.langNames[l.name] || l.name) + ': ', { bold: true, size: 21 }),
    t(lang === 'pt' ? nivelPt[l.level] || l.level : l.level, { size: 21 }),
  ])),
];

const doc = new Document({
  creator: prof.name, title: `${prof.name} – CV`,
  styles: { default: { document: { run: { font: FONT, size: 21, color: '374151' } } } },
  numbering: { config: [{ reference: 'b', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT,
    style: { paragraph: { indent: { left: 360, hanging: 240 } } } }] }] },
  sections: [{ properties: { page: { size: { width: 11906, height: 16838 },
    margin: { top: 1000, bottom: 1000, left: 1080, right: 1080 } } }, children }],
});

Packer.toBuffer(doc).then(b => { fs.writeFileSync(saida, b); console.log('ok: ' + saida); });
