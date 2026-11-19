/**
 * Single directory of every shop that can send or receive work on a coach.
 * `slug` matches the frontend shop slugs; `code` is the railway shop code used by inter-shop memos.
 * Codes marked (placeholder) were not present in the supplied data - confirm them with the workshop.
 */
const SHOPS = [
  { slug: 'cw-tdh-shed',    code: '0516040', name: 'C&W / TDH (Running Shed)',            kind: 'shed',   receivesDefects: true  },
  { slug: 'carriage-wagon', code: '0516041', name: 'Carriage & Wagon Shop / TDH',          kind: 'repair', receivesDefects: true  }, // placeholder code
  { slug: 'machine-shop',   code: '0516023', name: 'Machine Shop',                         kind: 'repair', receivesDefects: true  },
  { slug: 'blacksmith',     code: '0516022', name: 'Black Smith Shop',                     kind: 'repair', receivesDefects: true  },
  { slug: 'tin-copper',     code: '0516033', name: 'Tin & Copper Smith Shop',              kind: 'repair', receivesDefects: true  },
  { slug: 'welding',        code: '0516035', name: 'Welding Shop',                         kind: 'repair', receivesDefects: true  },
  { slug: 'boiler-welding', code: '0516036', name: 'Boiler & Welding',                     kind: 'repair', receivesDefects: true  }, // placeholder code
  { slug: 'paint-shop',     code: 'PNT',     name: 'Paint Shop',                           kind: 'repair', receivesDefects: true  },
  { slug: 'painting',       code: '0516030', name: 'Painting Shop',                        kind: 'repair', receivesDefects: true  },
  { slug: 'trimming',       code: '0516018', name: 'Trimming & Upholstering',              kind: 'repair', receivesDefects: true  },
  { slug: 'motor',          code: '0516039', name: 'Motor Shop',                           kind: 'repair', receivesDefects: true  },
  { slug: 'electrical',     code: '0516010', name: 'Electrical / Electronics & Communications', kind: 'repair', receivesDefects: true },
  { slug: 'wheel-shop',     code: '0516050', name: 'Wheel & Bogie Shop',                   kind: 'repair', receivesDefects: true  },
  { slug: 'carpenter',      code: '0516026', name: 'Carpenter Shop',                       kind: 'repair', receivesDefects: true  }, // placeholder code
  { slug: 'erecting',       code: '0516045', name: 'Erecting',                             kind: 'repair', receivesDefects: true  }, // placeholder code
  { slug: 'admin-stores',   code: '0516001', name: 'General Administration & Stores',      kind: 'office', receivesDefects: false }, // placeholder code
  { slug: 'administration', code: '0516000', name: 'Workshop Administration (IC/TDH)',     kind: 'office', receivesDefects: false }, // placeholder code
  { slug: 'pco',            code: '0516060', name: 'PCO (Planning & Control Office)',      kind: 'office', receivesDefects: false }, // placeholder code
  { slug: 'rpf',            code: '0516070', name: 'RPF (Gate)',                           kind: 'gate',   receivesDefects: false }, // placeholder code
];

const bySlug = Object.fromEntries(SHOPS.map((s) => [s.slug, s]));
const byCode = Object.fromEntries(SHOPS.map((s) => [s.code, s]));

module.exports = {
  SHOPS,
  shopBySlug: (slug) => bySlug[slug] || null,
  shopByCode: (code) => byCode[code] || null,
  defectShops: () => SHOPS.filter((s) => s.receivesDefects),
  HOME_SHED: 'cw-tdh-shed',
  WORKSHOP_CW: 'carriage-wagon',
};
