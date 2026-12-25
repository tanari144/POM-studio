export const APP_META = {
  title: 'First-Principles Michel-Lévy & Banded Spherulite POM Studio',
  shortTitle: 'Michel-Lévy & Spherulite POM Studio',
  version: '2.3.1',
  year: 2026,
  author: 'Shyam Sundar Pratap Tanari',
  authorCitation: 'Tanari, S. S. P.',
  role: 'Designed, developed and maintained by Shyam Sundar Pratap Tanari',
  affiliation: '', // optional, e.g. 'Department of …, University of …'
  contact: '', // optional e-mail or ORCID iD
  url: 'https://tanari144.github.io/POM-studio/', // public URL of the hosted tool
  doi: '', // e.g. a Zenodo DOI for this version
  license: 'CC0 1.0 (public domain dedication)',
  licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
  licenseNote:
    'No rights reserved. You may use, copy, modify and publish this tool and everything it generates — charts, images, tables and scripts — for any purpose, including commercial use, without asking permission. Citation is appreciated but not required.'
};

export const citationText = () =>
  `${APP_META.authorCitation} (${APP_META.year}). ${APP_META.title} (Version ${APP_META.version}) [Software]` +
  (APP_META.url ? `. ${APP_META.url}` : '') +
  (APP_META.doi ? `. https://doi.org/${APP_META.doi}` : '') +
  '.';

/** One-line credit used on exported figures, data files and scripts. */
export const creditLine = () =>
  `${APP_META.shortTitle} v${APP_META.version}, by ${APP_META.author}; ${APP_META.license}`;
