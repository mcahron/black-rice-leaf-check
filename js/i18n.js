// Language switch for the farmer-facing screens: Filipino (tl, default) and
// English (en). Result-card text lives in simple_text.js. Research screens
// (log, export, test settings) stay in English.

const LANG_KEY = 'brl-lang';
export let lang = ['tl', 'en'].includes(localStorage.getItem(LANG_KEY)) ? localStorage.getItem(LANG_KEY) : 'tl';
export function setLang(l) {
  lang = l;
  localStorage.setItem(LANG_KEY, l);
  document.documentElement.lang = l === 'tl' ? 'fil' : 'en';
}
setLang(lang);

const S = {
  tl: {
    model: 'Model', capture: 'Kuha', live: 'Live', image: 'Litrato', log: 'Talaan', menu: 'Menu',
    guide: 'Ilagay ang dahon sa loob ng kahon',
    camBlocked: 'Hindi pinayagan ang camera. Pindutin ang lock o settings sa tabi ng address, piliin ang Allow sa Camera, saka pindutin ang Subukan ulit.',
    camBlockedIOS: 'Hindi pinayagan ang camera. Sa iPhone, buksan ang Settings > Safari > Camera at piliin ang Allow, saka pindutin ang Subukan ulit.',
    camNone: 'Walang magamit na camera sa phone na ito.',
    camFail: 'Hindi mabuksan ang camera.',
    camStill: 'Puwede pa ring suriin ang naka-save na litrato gamit ang button na Litrato.',
    camRetry: 'Subukan ulit ang camera',
    loading: 'naglo-load…', loadFailed: 'hindi na-load',
    noModel: 'Walang naka-load na model.', camNotReady: 'Hindi pa handa ang camera.',
    checkFailed: 'Hindi natapos ang pagsusuri: ',
    pauseToRead: 'I-pause para makita ang gagawin',
    openGuide: 'Buksan ang resulta',
    backLive: 'Bumalik sa live',
    saveImage: 'I-save ang litrato',
    firstModel: 'Unang model', otherModelSame: 'Ibang model, parehong litrato',
    nowUsing: 'Gamit na ngayon: ',
    tipInstall: 'Tip: Menu \u2192 Install para magkaroon ng icon ang app',
    langItem: 'Wika / Language: English',
    scoresTitle: 'Mga posibleng sagot', showAll: 'Ipakita lahat (12)', topPill: 'Pinakamataas',
    researchTitle: 'Itala ang tamang sagot', refQuestion: 'Ano talaga ang nasa litrato? (para sa research)',
    notRecorded: 'Hindi alam', saved: 'Naitala na', photoId: 'ID ng litrato',
    chooseModel: 'Pumili ng model', modelNote: 'Pareho ang litrato at payo; ang model lang ang nagbabago.',
    ftName: 'Fine-tuned', baseName: 'Frozen baseline', ftShort: 'Fine-tuned', baseShort: 'Frozen',
    recommended: 'Inirerekomenda', forResearch: 'Para sa research',
    ftDesc: 'Mas tumpak. Gamitin ito sa bukid.', baseDesc: 'Pinaghahambingan lang (mas mahina).',
    issues: {
      'Image too dark': 'Masyadong madilim',
      'Image too bright': 'Masyadong maliwanag',
      'No visible leaf detail': 'Walang makitang dahon',
      'Image too blurry': 'Malabo ang litrato',
    },
  },
  en: {
    model: 'Model', capture: 'Capture', live: 'Live', image: 'Photo', log: 'Log', menu: 'Menu',
    guide: 'Place the leaf inside the box',
    camBlocked: 'Camera access was blocked. Tap the lock or settings icon next to the address, allow Camera, then tap Try again.',
    camBlockedIOS: 'Camera access was blocked. On iPhone open Settings > Safari > Camera and choose Allow, then tap Try again.',
    camNone: 'No usable camera was found on this phone.',
    camFail: 'The camera could not be started.',
    camStill: 'You can still check a saved photo with the Photo button.',
    camRetry: 'Try camera again',
    loading: 'loading…', loadFailed: 'failed to load',
    noModel: 'No model loaded.', camNotReady: 'Camera is not ready.',
    checkFailed: 'Check failed: ',
    pauseToRead: 'Pause to see what to do',
    openGuide: 'Open result',
    backLive: 'Back to live',
    saveImage: 'Save photo',
    firstModel: 'First model', otherModelSame: 'Other model, same photo',
    nowUsing: 'Now using ',
    tipInstall: 'Tip: Menu \u2192 Install on this phone to add the app icon',
    langItem: 'Language / Wika: Filipino',
    scoresTitle: 'Possible answers', showAll: 'Show all (12)', topPill: 'Top',
    researchTitle: 'Record the true label', refQuestion: 'What is really in the photo? (for research)',
    notRecorded: 'Not recorded', saved: 'Saved', photoId: 'Photo ID',
    chooseModel: 'Choose model', modelNote: 'Same photo and advice; only the model changes.',
    ftName: 'Fine-tuned', baseName: 'Frozen baseline', ftShort: 'Fine-tuned', baseShort: 'Frozen',
    recommended: 'Recommended', forResearch: 'For research',
    ftDesc: 'More accurate. Use this in the field.', baseDesc: 'Comparison model only (weaker).',
    issues: {
      'Image too dark': 'Too dark',
      'Image too bright': 'Too bright',
      'No visible leaf detail': 'No leaf visible',
      'Image too blurry': 'Blurry photo',
    },
  },
};

export const t = key => (S[lang][key] !== undefined ? S[lang][key] : S.en[key]);
export const tIssue = issue => (issue && S[lang].issues[issue]) || issue;
