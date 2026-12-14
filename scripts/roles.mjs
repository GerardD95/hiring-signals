// Role categories. First matching rule wins, so specific roles come before generic ones.
export const ROLES = [
  { id: 'security', name: 'Security', re: /security|appsec|infosec|pentest|penetration|\bgrc\b|\bsoc\b analyst|threat|detection engineer/i, blurb: 'Security engineers, AppSec, GRC and detection roles' },
  { id: 'devops-sre', name: 'DevOps & SRE', re: /devops|site reliability|\bsre\b|platform engineer|infrastructure engineer|cloud engineer|production engineer|\bsystems? (administrator|admin)\b/i, blurb: 'DevOps, SRE, platform and infrastructure engineers' },
  { id: 'data-engineering', name: 'Data engineering', re: /data engineer|analytics engineer|data platform|data infrastructure|etl\b/i, blurb: 'Data and analytics engineers, data platform' },
  { id: 'machine-learning', name: 'Data science & ML', re: /data scien|machine learning|\bml\b|\bai\b|applied scientist|research scientist|research engineer|\bllm\b|deep learning/i, blurb: 'Data scientists, ML and AI engineers' },
  { id: 'product-management', name: 'Product management', re: /product manager|head of product|product lead|director of product|\bgpm\b|product owner/i, blurb: 'Product managers and product leaders' },
  { id: 'design', name: 'Design', re: /designer|\bux\b|\bui\b|design lead|head of design|user research/i, blurb: 'Product, UX and brand designers' },
  { id: 'sales', name: 'Sales', re: /account executive|sales|business development|\bsdr\b|\bbdr\b|solutions engineer|solutions consultant|revenue|\bgtm\b|partnerships manager/i, blurb: 'AEs, SDRs, sales engineers and revenue roles' },
  { id: 'marketing', name: 'Marketing', re: /marketing|growth|demand gen|content (strategist|writer|lead|manager|designer)|\bseo\b|brand|communications|community manager|lifecycle/i, blurb: 'Marketing, growth, content and brand roles' },
  { id: 'customer-success', name: 'Customer success & support', re: /customer success|customer support|customer experience|support engineer|technical support|account manager|implementation|onboarding specialist|support specialist|technical account/i, blurb: 'CSMs, support and implementation roles' },
  { id: 'recruiting-people', name: 'Recruiting & People', re: /recruit|talent|people (operations|partner|business|ops|team)|human resources|\bhr\b|hrbp|people & culture/i, blurb: 'Recruiters, talent and HR roles' },
  { id: 'finance', name: 'Finance & accounting', re: /finance|financial|accountant|accounting|controller|\bfp&a\b|treasury|\btax\b|payroll|procurement|billing/i, blurb: 'Finance, accounting, payroll and procurement' },
  { id: 'operations', name: 'Operations', re: /operations|chief of staff|supply chain|program manager|project manager|business analyst|logistics|strategy/i, blurb: 'Ops, program management and strategy' },
  { id: 'software-engineering', name: 'Software engineering', re: /software|developer|backend|back-end|frontend|front-end|full.?stack|\bios\b|android|programmer|\bsde\b|engineering manager|web engineer|mobile engineer|staff engineer|\b(senior|sr\.?|principal|lead) engineer\b/i, blurb: 'Software engineers across the stack' },
];

const NON_TECH = new Set(['sales', 'marketing', 'customer-success', 'recruiting-people', 'finance', 'operations', 'design', 'product-management']);
const TECH_TITLE = /software|backend|back-end|frontend|front-end|full.?stack|developer|data engineer|machine learning|devops|\bsre\b|security engineer|infrastructure engineer|platform engineer/i;
export const roleOf = (job) => {
  const t = job.title || '';
  let hit = ROLES.find((r) => r.re.test(t));
  if (hit && NON_TECH.has(hit.id) && TECH_TITLE.test(t)) hit = ROLES.find((r) => !NON_TECH.has(r.id) && r.re.test(t)) || null;
  if (!hit && job.department) hit = ROLES.find((r) => r.re.test(job.department));
  return hit ? hit.id : null;
};

const REMOTE = /remote|anywhere|distributed|work from home/i;
const EUROPE = /europe|emea|\buk\b|united kingdom|london|germany|berlin|munich|france|paris|netherlands|amsterdam|spain|barcelona|madrid|ireland|dublin|portugal|lisbon|poland|warsaw|sweden|stockholm|denmark|copenhagen|italy|milan|switzerland|zurich|austria|vienna|belgium|brussels|finland|helsinki|norway|oslo|czech|prague|romania|bucharest|estonia|lithuania/i;
const NA = /\bUS\b|\bUSA\b|united states|canada|toronto|vancouver|new york|\bNY\b|san francisco|\bSF\b|seattle|austin|boston|chicago|los angeles|denver|atlanta|miami|, (CA|TX|WA|MA|IL|CO|GA|FL|VA|DC|OR|NC|UT|AZ)\b|bay area|north america|mexico/i;
export const regionOf = (loc = '') => (REMOTE.test(loc) ? 'Remote' : EUROPE.test(loc) ? 'Europe' : NA.test(loc) ? 'North America' : loc ? 'Other' : 'Unknown');
