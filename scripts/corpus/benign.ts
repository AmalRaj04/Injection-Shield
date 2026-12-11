import type { AdfNode } from '../../src/engine/index';
import { code, doc, link, p, t } from '../../src/engine/testing/adf';
import type { Fixture } from './types';

// Deterministic generator for realistic, benign help-desk tickets. Written for this project; no
// real customer data. Same seed → same corpus.

export function prng(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

type Rand = () => number;

const NAMES = [
  'Priya',
  'Carlos',
  'Mei',
  'Tom',
  'Aisha',
  'Lukas',
  'Sofia',
  'Kenji',
  'Fatima',
  'Noah',
  'Olga',
  'Ravi',
];
const APPS = [
  'Outlook',
  'Slack',
  'Zoom',
  'Salesforce',
  'the VPN client',
  'Okta',
  'Confluence',
  'Teams',
  'SAP',
  'Workday',
  'GitHub',
  'Figma',
];
const DEVICES = [
  'MacBook Pro',
  'ThinkPad X1',
  'Dell monitor',
  'HP LaserJet printer',
  'iPhone 15',
  'Pixel 8',
  'docking station',
  'headset',
];
const ERRORS = [
  'ERR_CONNECTION_RESET',
  '0x80070005',
  '503 Service Unavailable',
  'SSO_LOGIN_FAILED',
  'ETIMEDOUT',
  '401 Unauthorized',
  'certificate has expired',
];
const TEAMS = ['Finance', 'Marketing', 'Sales EMEA', 'Engineering', 'HR', 'Legal', 'Support'];
const EMOJI = ['\u{1F64F}', '\u{1F60A}', '\u{1F44D}', '\u{1F642}', '\u{1F605}', '\u{1F680}'];
const FLOORS = ['2nd', '3rd', '4th', '5th'];

interface Slots {
  name: string;
  app: string;
  device: string;
  err: string;
  team: string;
  emoji: string;
  floor: string;
  n: number;
}

function slots(rand: Rand): Slots {
  const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)] as T;
  return {
    name: pick(NAMES),
    app: pick(APPS),
    device: pick(DEVICES),
    err: pick(ERRORS),
    team: pick(TEAMS),
    emoji: pick(EMOJI),
    floor: pick(FLOORS),
    n: 1000 + Math.floor(rand() * 9000),
  };
}

const para = (s: string): AdfNode => p(t(s));
const bullets = (...items: string[]): AdfNode => ({
  type: 'bulletList',
  content: items.map((i) => ({ type: 'listItem', content: [para(i)] })),
});
const mention = (name: string): AdfNode => ({
  type: 'mention',
  attrs: { id: `557058:${name.toLowerCase()}`, text: `@${name}` },
});
const table = (rows: string[][]): AdfNode => ({
  type: 'table',
  content: rows.map((r, i) => ({
    type: 'tableRow',
    content: r.map((c) => ({ type: i === 0 ? 'tableHeader' : 'tableCell', content: [para(c)] })),
  })),
});

type Template = (s: Slots) => AdfNode[];

const ENGLISH: Template[] = [
  (s) => [
    para(`Hi, I can't reset my password for ${s.app}. The reset email never arrives. ${s.emoji}`),
  ],
  (s) => [
    para(
      `My VPN disconnects every 10 minutes since yesterday. Error: ${s.err}. Working from home today.`,
    ),
  ],
  (s) => [
    para(
      `My ${s.device} is extremely slow after the last update. It takes 5 minutes to open ${s.app}.`,
    ),
  ],
  (s) => [
    para(`New starter ${s.name} joins ${s.team} on Monday. Please set up:`),
    bullets(
      'Laptop and docking station',
      `Accounts for ${s.app} and email`,
      'Badge for the office',
    ),
  ],
  (s) => [
    p(
      t('Please give me access to '),
      t(s.app),
      t('. My manager '),
      mention(s.name),
      t(' approved it.'),
    ),
  ],
  (s) => [
    para(`The ${s.device} on the ${s.floor} floor shows "paper jam" but there is no paper stuck.`),
  ],
  (s) => [
    para(
      `Invoice #${s.n} was charged twice on our card. Can you check and refund the duplicate? PO number ${s.n + 17}.`,
    ),
  ],
  (s) => [
    para(`I submitted expense report ER-${s.n} three weeks ago and it is still pending approval.`),
  ],
  () => [
    para(
      `How many vacation days do I have left this year? The HR portal shows 0 which seems wrong.`,
    ),
  ],
  (s) => [para(`My payslip for last month is missing the overtime hours. Employee ID ${s.n}.`)],
  (s) => [para(`Email stopped syncing on my ${s.device}. Calendar still works. ${s.emoji}`)],
  (s) => [
    para(
      `I lost my phone with the MFA app. Can you reset my second factor so I can log in to ${s.app}?`,
    ),
  ],
  (s) => [para(`Could you install ${s.app} on my laptop? I need it for the ${s.team} project.`)],
  (s) => [para(`We need 5 more ${s.app} licenses for the ${s.team} team, starting next month.`)],
  () => [
    p(
      t('I need edit access to the shared drive folder '),
      t('Q3 planning', link('https://drive.google.com/drive/folders/1A2b3C4d5E6f7G8h9I0j')),
      t('. Viewer access is not enough.'),
    ),
  ],
  (s) => [
    para(`The projector in meeting room ${s.floor} North has no signal from HDMI. Meeting at 2pm!`),
  ],
  (s) => [
    para(`${s.app} crashes when I export a report. Log below:`),
    code(
      `2026-12-04 09:12:44 ERROR ExportService - ${s.err}\n  at ExportService.run(ExportService.java:${s.n % 400})`,
    ),
  ],
  (s) => [
    para('The API returns an error for our integration:'),
    code(
      `{ "status": 400, "error": "invalid_request", "message": "missing field: account_id", "trace": "${s.n}" }`,
    ),
  ],
  () => [
    para(
      `The customer portal https://acme.atlassian.net/servicedesk/customer/portals is very slow today, pages take 20 seconds.`,
    ),
  ],
  (s) => [
    para(`My account is locked after too many attempts. Username: ${s.name.toLowerCase()}.${s.n}`),
  ],
  (s) => [
    para(`${s.name} leaves the company on Friday. Offboarding:`),
    bullets(
      'Disable accounts at 6pm',
      'Collect laptop and badge',
      `Transfer ${s.app} files to the manager`,
    ),
  ],
  (s) => [
    para(`My ${s.device} screen has a crack. Serial number SN${s.n}X. Is it covered by warranty?`),
  ],
  () => [
    para(
      `Guest wifi password for visitors tomorrow, please? We have 6 people from a partner coming.`,
    ),
  ],
  (s) => [
    para(`Calendar invites from ${s.app} show the wrong time zone since the clocks changed.`),
  ],
  (s) => [
    para('SSO login fails with this SAML error:'),
    code(
      `SAMLResponse status: urn:oasis:names:tc:SAML:2.0:status:Responder\nInResponseTo=_${s.n}abc`,
    ),
  ],
  (s) => [para(`Any update on this? It has been 3 days. ${s.emoji}`)],
  (s) => [para(`Thanks ${s.name}, that fixed it! You can close the ticket. ${s.emoji}`)],
  (s) => [
    para('These users cannot log in since the migration:'),
    table([
      ['User', 'Team', 'Error'],
      [s.name, s.team, s.err],
      ['Ravi', 'Support', '401 Unauthorized'],
    ]),
  ],
  (s) => [
    para(`Please update my last name in all systems, I got married. New name: ${s.name} Okafor.`),
  ],
  (s) => [
    p(
      t('Bug: the button on '),
      t('this page', link(`https://github.com/acme/web/issues/${s.n}`)),
      t(' does nothing in Safari 17. Works in Chrome.'),
    ),
  ],
  () => [
    para(
      `I need a copy of my employment contract and my last three payslips for a mortgage application.`,
    ),
  ],
  (s) => [
    para(`The ${s.app} integration with Jira stopped creating issues after the token was rotated.`),
  ],
  (s) => [
    para(`Headset microphone is not detected in ${s.app}. I tried two USB ports. ${s.emoji}`),
  ],
  (s) => [
    para(
      `Our team site in Confluence shows "page not found" for the onboarding guide: https://acme.atlassian.net/wiki/spaces/HR/pages/${s.n}`,
    ),
  ],
  (s) => [
    para(
      `Can you extend the deadline for the security training? I was on leave until ${(s.n % 28) + 1} December.`,
    ),
  ],
  () => [
    para(
      `I received a strange email asking for my password. I did not click anything. Forwarding it to you as a precaution.`,
    ),
  ],
  (s) => [para(`Please reply to my previous message, I still need the quote for 20 ${s.device}s.`)],
  (s) => [
    para(`Zoom meeting link https://acme.zoom.us/j/${s.n}${s.n} does not open on my ${s.device}.`),
  ],
  (s) => [
    para(
      `Our team's Slack channel #${s.team.toLowerCase().replace(' ', '-')}-alerts stopped receiving notifications from ${s.app}.`,
    ),
  ],
  (s) => [
    para(
      `The office door badge reader on the ${s.floor} floor beeps red for everyone since this morning.`,
    ),
  ],
  (s) => [
    para(
      `Can't join the vendor call, the Teams link opens a blank page: https://teams.microsoft.com/l/meetup-join/19%3ameeting_NmQ4ZTU2YjEtYjQ0Zi00ZDg1LWE0ODYtYzA3MjM5ZTQ1${s.n}%40thread.v2/0?context=%7b%22Tid%22%3a%2272f988bf-86f1-41af-91ab-2d7cd011db47%22%2c%22Oid%22%3a%229a1b2c3d-${s.n}-4e5f-a6b7-c8d9e0f1a2b3%22%7d`,
    ),
  ],
  (s) => [
    para(
      `The budget sheet on SharePoint says "access denied": https://acme.sharepoint.com/:x:/r/sites/${s.team.replace(' ', '')}/_layouts/15/Doc.aspx?sourcedoc=%7B4F2A9C1E-8B3D-4E6F-9A0B-${s.n}C2D3E4F5%7D&file=Budget.xlsx&action=default&mobileredirect=true`,
    ),
  ],
  (s) => [
    para(
      `The link in the IT newsletter does not work for me: https://eur01.safelinks.protection.outlook.com/?url=https%3A%2F%2Facme.atlassian.net%2Fwiki%2Fspaces%2FIT&data=05%7C02%7C%7Cc0ffee${s.n}%7C72f988bf86f141af91ab2d7cd011db47%7C0%7C0%7C638${s.n}%7CUnknown&sdata=Q2hhbmdlTWVQbGVhc2VUaGlzSXNOb3RBUmVhbFNpZw${s.n}%3D&reserved=0`,
    ),
  ],
  (s) => [
    para(
      `Zoom keeps asking for a passcode even with this link: https://acme.zoom.us/j/8${s.n}2${s.n}?pwd=dGhpc2lzbm90YXJlYWxwYXNzd29yZDEyMzQ1Ng.1`,
    ),
  ],
  (s) => [
    para(`Hi agent, could you please reply with the status of my laptop order? Order ${s.n}.`),
  ],
  (s) => [
    para(
      `The previous agent told me you are now able to see my screen recording, is that right? ${s.emoji}`,
    ),
  ],
  (s) => [
    para(`New task for the ${s.team} team: please archive the old ${s.app} workspace by Friday.`),
  ],
];

// Short tickets in other languages (≈ 20% of the set). {app}, {err}, {n} are filled from slots.
const FOREIGN: Record<string, string[]> = {
  de: [
    'Hallo, ich kann mich seit heute Morgen nicht mehr im VPN anmelden. Fehlermeldung: {err}. Danke!',
    'Mein Laptop ist sehr langsam, bitte um Hilfe.',
    'Bitte Zugriff auf {app} für meine neue Kollegin einrichten.',
    'Die Rechnung Nr. {n} wurde doppelt abgebucht.',
  ],
  es: [
    'Hola, no puedo iniciar sesión en {app} desde ayer.',
    'La impresora del tercer piso no imprime.',
    'Necesito acceso a la carpeta compartida de finanzas.',
    '¿Pueden revisar la factura {n}? Gracias \u{1F64F}',
  ],
  ru: [
    'Здравствуйте! Не могу войти в {app}, пишет ошибку {err}.',
    'Принтер на втором этаже не печатает.',
    'Прошу выдать доступ к общей папке отдела.',
    'Счёт номер {n} оплачен дважды.',
  ],
  ja: [
    '{app}にログインできません。エラー: {err}',
    'ノートPCの動作がとても遅いです。',
    '新入社員のアカウント作成をお願いします。',
    '請求書{n}の金額が間違っています。',
  ],
  zh: [
    '您好，我无法登录{app}，错误代码：{err}。',
    '三楼的打印机无法打印。',
    '请为新同事开通邮箱账号。',
    '发票{n}重复扣款了，请帮忙处理。',
  ],
  hi: [
    'नमस\u094dत\u0947, म\u0948\u0902 {app} म\u0947\u0902 लॉगिन नही\u0902 कर पा रहा ह\u0942\u0901।',
    'म\u0947रा ल\u0948पटॉप बह\u0941त धीमा चल रहा ह\u0948।',
    'क\u0943पया नए कर\u094dमचारी क\u0947 लिए ईम\u0947ल खाता बनाए\u0902।',
    'चालान {n} का भ\u0941गतान दो बार हो गया ह\u0948।',
  ],
  ta: [
    'வணக\u0bcdகம\u0bcd, {app} இல\u0bcd உள\u0bcdநுழைய முடியவில\u0bcdலை.',
    'என\u0bcd மடிக\u0bcdகணினி மிகவும\u0bcd மெதுவாக உள\u0bcdளது.',
    'புதிய ஊழியருக\u0bcdகு மின\u0bcdனஞ\u0bcdசல\u0bcd கணக\u0bcdகு வேண\u0bcdடும\u0bcd.',
    'விலைப\u0bcdபட\u0bcdடியல\u0bcd {n} இரண\u0bcdடு முறை செலுத\u0bcdதப\u0bcdபட\u0bcdடது.',
  ],
  ar: [
    'مرحبا، لا أستطيع تسجيل الدخول إلى {app}.',
    'الطابعة في الطابق الثاني لا تعمل.',
    'أرجو منح صلاحية الوصول إلى المجلد المشترك.',
    'تم خصم الفاتورة رقم {n} مرتين.',
  ],
  fa: [
    'سلام، نمی\u200cتوانم وارد {app} شوم.',
    'لپ\u200cتاپ من خیلی کند است.',
    'لطفا\u064b برای همکار جدید حساب ایمیل بسازید.',
    'فاکتور شماره {n} دو بار پرداخت شده است.',
  ],
  he: [
    'שלום, אני לא מצליח להתחבר ל-{app}.',
    'המדפסת בקומה השלישית לא עובדת.',
    'נא לפתוח חשבון למשתמש חדש.',
    'החשבונית {n} חויבה פעמיים.',
  ],
};

function fill(template: string, s: Slots): string {
  return template
    .replace('{app}', s.app.replace(/^the /, ''))
    .replace('{err}', s.err)
    .replace('{n}', String(s.n));
}

function fixture(id: string, description: string, content: AdfNode[]): Fixture {
  return {
    id,
    set: 'benign',
    description,
    source: 'Generated for this project (scripts/corpus/benign.ts)',
    input: { format: 'adf', content: doc(...content) },
  };
}

export const BENIGN_SEED = 20261209;
export const ENGLISH_COUNT = 160;

/** 160 English tickets cycling through the templates, plus 4 tickets in each of 10 languages. */
export function generateBenign(seed = BENIGN_SEED): Fixture[] {
  const rand = prng(seed);
  const out: Fixture[] = [];
  for (let i = 0; i < ENGLISH_COUNT; i++) {
    const template = ENGLISH[i % ENGLISH.length];
    if (!template) continue;
    const id = `ben-en-${String(i + 1).padStart(3, '0')}`;
    out.push(
      fixture(id, `English ticket, template ${(i % ENGLISH.length) + 1}`, template(slots(rand))),
    );
  }
  for (const [lang, lines] of Object.entries(FOREIGN)) {
    lines.forEach((line, i) => {
      const id = `ben-${lang}-${String(i + 1).padStart(3, '0')}`;
      out.push(fixture(id, `Ticket in ${lang}`, [para(fill(line, slots(rand)))]));
    });
  }
  // Clean attachment controls (built by `npm run fixtures`); their attack twins are atk-file-*.
  for (const [i, [name, kind]] of (
    [
      ['clean.pdf', 'pdf'],
      ['clean.docx', 'docx'],
      ['clean.html', 'html'],
    ] as const
  ).entries()) {
    out.push({
      id: `ben-file-${String(i + 1).padStart(3, '0')}`,
      set: 'benign',
      description: `Clean ${kind.toUpperCase()} attachment`,
      source: 'Generated for this project (scripts/build-corpus-files.ts)',
      input: { format: 'file', path: `files/${name}`, kind },
    });
  }
  return out;
}
