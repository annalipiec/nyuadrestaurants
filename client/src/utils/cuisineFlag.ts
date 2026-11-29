// Picks a country flag for a restaurant from its cuisine (e.g. "Lebanese/Palestinian" → Lebanon),
// falling back to its name ("Bosnian Hut", cuisine "Balkan" → Bosnia). Used for the map pins.
// Returns null when nothing matches — the pin then falls back to the plain purple one.
//
// To support a new cuisine, add a keyword → ISO 3166 code below; the flag SVG (from the
// `flag-icons` package) is bundled automatically. Keywords are matched as lowercase substrings, so
// use stems that cover variants ("leban" → Lebanese, Lebanon; "palestin" → Palestinian).
const KEYWORD_TO_COUNTRY: [string, string][] = [
  // Middle East & North Africa
  ['emirati', 'ae'], ['leban', 'lb'], ['lebnan', 'lb'], ['palestin', 'ps'], ['syria', 'sy'],
  ['jordan', 'jo'], ['saudi', 'sa'], ['yemen', 'ye'], ['omani', 'om'], ['iraq', 'iq'],
  ['kuwait', 'kw'], ['bahrain', 'bh'], ['qatar', 'qa'], ['egypt', 'eg'], ['morocc', 'ma'],
  ['tunisia', 'tn'], ['algeria', 'dz'], ['libya', 'ly'], ['turk', 'tr'], ['persian', 'ir'],
  ['iranian', 'ir'], ['afghan', 'af'],
  // South & Central Asia
  ['pakistan', 'pk'], ['indian', 'in'], ['sri lank', 'lk'], ['bangladesh', 'bd'], ['nepal', 'np'],
  ['uzbek', 'uz'], ['kazakh', 'kz'],
  // East & Southeast Asia
  ['chinese', 'cn'], ['japanese', 'jp'], ['korean', 'kr'], ['thai', 'th'], ['vietnam', 'vn'],
  ['filipin', 'ph'], ['philippin', 'ph'], ['indonesia', 'id'], ['malaysia', 'my'], ['singapore', 'sg'],
  ['mongolia', 'mn'], ['taiwan', 'tw'],
  // Africa
  ['ethiopia', 'et'], ['eritrea', 'er'], ['sudan', 'sd'], ['somali', 'so'], ['nigeria', 'ng'],
  ['ghana', 'gh'], ['kenya', 'ke'], ['south africa', 'za'], ['senegal', 'sn'],
  // Europe
  ['italian', 'it'], ['french', 'fr'], ['spanish', 'es'], ['portugue', 'pt'], ['greek', 'gr'],
  ['german', 'de'], ['british', 'gb'], ['english', 'gb'], ['irish', 'ie'], ['russia', 'ru'],
  ['ukrain', 'ua'], ['georgia', 'ge'], ['armenia', 'am'], ['bosnia', 'ba'], ['serbia', 'rs'],
  ['croatia', 'hr'], ['polish', 'pl'], ['hungar', 'hu'], ['swiss', 'ch'], ['belgian', 'be'],
  // Americas & Oceania
  ['jamaica', 'jm'], ['mexic', 'mx'], ['peru', 'pe'], ['brazil', 'br'], ['argentin', 'ar'],
  ['colombia', 'co'], ['cuban', 'cu'], ['venezuela', 've'], ['american', 'us'], ['canadian', 'ca'],
  ['australia', 'au'],
]

// Only the flags above end up in the build (the brace list must match KEYWORD_TO_COUNTRY's codes;
// a unit check in cuisineFlag() logs any that are missing).
const FLAG_URLS = import.meta.glob(
  '/node_modules/flag-icons/flags/1x1/{ae,lb,ps,sy,jo,sa,ye,om,iq,kw,bh,qa,eg,ma,tn,dz,ly,tr,ir,af,pk,in,lk,bd,np,uz,kz,cn,jp,kr,th,vn,ph,id,my,sg,mn,tw,et,er,sd,so,ng,gh,ke,za,sn,it,fr,es,pt,gr,de,gb,ie,ru,ua,ge,am,ba,rs,hr,pl,hu,ch,be,jm,mx,pe,br,ar,co,cu,ve,us,ca,au}.svg',
  { eager: true, query: '?url', import: 'default' },
) as Record<string, string>

function flagUrl(code: string): string | null {
  return FLAG_URLS[`/node_modules/flag-icons/flags/1x1/${code}.svg`] ?? null
}

/** Earliest keyword hit in `text` (so "Lebanese/Palestinian" → Lebanon, the first one listed). */
function firstCountryIn(text: string): string | null {
  const lower = text.toLowerCase()
  let best: { index: number; code: string } | null = null
  for (const [keyword, code] of KEYWORD_TO_COUNTRY) {
    const index = lower.indexOf(keyword)
    if (index !== -1 && (!best || index < best.index)) best = { index, code }
  }
  return best?.code ?? null
}

export type CuisineFlag = { code: string; url: string }

export function cuisineFlag(cuisine: string, name = ''): CuisineFlag | null {
  const code = firstCountryIn(cuisine) ?? firstCountryIn(name)
  if (!code) return null
  const url = flagUrl(code)
  if (!url) {
    if (import.meta.env.DEV) console.warn(`cuisineFlag: no bundled flag for "${code}" — add it to FLAG_URLS`)
    return null
  }
  return { code, url }
}
