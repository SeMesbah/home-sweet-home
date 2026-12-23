/**
 * Crisis lines. Only numbers read on the organisation's own page or an official government page
 * belong here: a wrong number can hurt someone. Check them again before every public release.
 */
export interface CrisisLine {
  country: string;
  name: string;
  number: string;
  hours: string;
  languages?: string;
  source: string;
  checked: string;
}

const checked = '2026-12-23';
const allDay = 'Day and night, every day';

export const EMERGENCY: Pick<CrisisLine, 'number' | 'source' | 'checked'> = {
  number: '112',
  source: 'https://digital-strategy.ec.europa.eu/en/policies/112',
  checked,
};

export const CRISIS_LINES: CrisisLine[] = [
  {
    country: 'Australia',
    name: 'Lifeline',
    number: '13 11 14',
    hours: allDay,
    languages: 'English',
    source: 'https://www.lifeline.org.au/',
    checked,
  },
  {
    country: 'Austria',
    name: 'TelefonSeelsorge',
    number: '142',
    hours: allDay,
    source: 'https://www.telefonseelsorge.at/',
    checked,
  },
  {
    country: 'Belgium',
    name: 'Zelfmoordlijn (Dutch)',
    number: '1813',
    hours: allDay,
    source: 'https://www.zelfmoord1813.be/',
    checked,
  },
  {
    country: 'Belgium',
    name: 'Centre de Prévention du Suicide (French)',
    number: '0800 32 123',
    hours: allDay,
    source:
      'https://www.preventionsuicide.be/actualites/journee-mondiale-de-prevention-du-suicide-2026',
    checked,
  },
  {
    country: 'Canada',
    name: '9-8-8, call or text',
    number: '988',
    hours: allDay,
    source: 'https://988.ca/',
    checked,
  },
  {
    country: 'France',
    name: '3114, suicide prevention',
    number: '3114',
    hours: allDay,
    source: 'https://3114.fr/',
    checked,
  },
  {
    country: 'Germany',
    name: 'TelefonSeelsorge',
    number: '0800 111 0 111',
    hours: allDay,
    source: 'https://www.telefonseelsorge.de/',
    checked,
  },
  {
    country: 'Germany',
    name: 'TelefonSeelsorge, second number',
    number: '0800 111 0 222',
    hours: allDay,
    source: 'https://www.telefonseelsorge.de/',
    checked,
  },
  {
    country: 'Germany',
    name: 'TelefonSeelsorge, short number',
    number: '116 123',
    hours: allDay,
    source: 'https://www.telefonseelsorge.de/',
    checked,
  },
  {
    country: 'India',
    name: 'Tele-MANAS',
    number: '14416',
    hours: allDay,
    source: 'https://www.dghs.mohfw.gov.in/national-mental-health-programme.php',
    checked,
  },
  {
    country: 'Ireland',
    name: 'Samaritans',
    number: '116 123',
    hours: allDay,
    source: 'https://www.samaritans.org/ireland/',
    checked,
  },
  {
    country: 'Italy',
    name: 'Telefono Amico Italia',
    number: '02 2327 2327',
    hours: allDay,
    source: 'https://www.telefonoamico.it/',
    checked,
  },
  {
    country: 'Netherlands',
    name: '113 Zelfmoordpreventie',
    number: '113',
    hours: `${allDay}. Only from inside the Netherlands`,
    source: 'https://www.113.nl/english',
    checked,
  },
  {
    country: 'New Zealand',
    name: '1737, call or text',
    number: '1737',
    hours: allDay,
    source: 'https://1737.org.nz/',
    checked,
  },
  {
    country: 'Portugal',
    name: 'Linha Nacional de Prevenção do Suicídio',
    number: '1411',
    hours: allDay,
    source: 'https://www.sns24.gov.pt/servico/linha-nacional-de-prevencao-do-suicidio',
    checked,
  },
  {
    country: 'Spain',
    name: 'Línea 024',
    number: '024',
    hours: allDay,
    source: 'https://www.sanidad.gob.es/linea024/home.htm',
    checked,
  },
  {
    country: 'Sweden',
    name: 'Mind Självmordslinjen',
    number: '90101',
    hours: allDay,
    source: 'https://www.chis.regionstockholm.se/nasp/information-och-stod/hjalplinjer-och-stod/',
    checked,
  },
  {
    country: 'Switzerland',
    name: 'Die Dargebotene Hand',
    number: '143',
    hours: allDay,
    source: 'https://www.143.ch/hilfesuchende/hilfesuchende-kontakt/',
    checked,
  },
  {
    country: 'Switzerland',
    name: 'Die Dargebotene Hand, in English',
    number: '0800 143 000',
    hours: '6 pm to 11 pm',
    languages: 'English',
    source: 'https://www.143.ch/',
    checked,
  },
  {
    country: 'United Kingdom',
    name: 'Samaritans',
    number: '116 123',
    hours: allDay,
    source: 'https://www.samaritans.org/how-we-can-help/contact-samaritan/',
    checked,
  },
  {
    country: 'United States',
    name: '988 Lifeline, call or text',
    number: '988',
    hours: allDay,
    source: 'https://988lifeline.org/',
    checked,
  },
];

export const OTHER_COUNTRIES_URL = 'https://findahelpline.com/';
