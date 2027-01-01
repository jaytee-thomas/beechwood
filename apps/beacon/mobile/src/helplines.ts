// United States numbers, from ovc.ojp.gov/helplines, fcc.gov (988) and the Poison Help line. Checked Dec 31, 2026.
export type Helpline = { name: string; about: string; call?: string; text?: string; say?: string };
export const HELPLINES: Helpline[] = [
  { name: '988 Lifeline', about: 'Crisis or thoughts of suicide. Veterans can press 1 after calling.', call: '988', text: '988' },
  { name: 'Domestic Violence Hotline', about: 'Someone at home is hurting or scaring you.', call: '8007997233', text: '88788', say: 'START' },
  { name: 'Sexual Assault Hotline', about: 'Help after an assault.', call: '8006564673', text: '64673', say: 'HOPE' },
  { name: 'Human Trafficking Hotline', about: 'You are being held or controlled, or you saw it.', call: '8883737888', text: '233733', say: 'HELP' },
  { name: 'Missing & Exploited Children', about: 'A child is missing.', call: '8008435678' },
  { name: 'Child Abuse Hotline', about: 'A child is being hurt.', call: '8004224453', text: '8004224453' },
  { name: 'Runaway Safeline', about: 'You left home, or are thinking about it.', call: '8007862929' },
  { name: 'Poison Help', about: 'Someone swallowed, breathed or touched something harmful.', call: '8002221222' },
  { name: 'Disaster Distress Helpline', about: 'Storms, fires, floods and what follows.', call: '8009855990', text: '8009855990' },
];
