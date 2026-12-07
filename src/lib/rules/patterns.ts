// Detection patterns for the six scam-hook stages.
// Pure data: English, romanised Hindi (Hinglish) and Devanagari Hindi phrases that scammers use.
// Matching runs on text where curly apostrophes are replaced by straight ones
// (same length, so match positions still point at the original text).

import type { Stage } from "../../types/analysis.ts";

export type StagePattern = {
  stage: Stage;
  pattern: RegExp;
  explanation: string;
};

const DONT = "(?:don'?t|do not|dont|never)";

/**
 * Let a written space match any run of whitespace (transcripts often have double
 * spaces or line breaks). " ?" becomes "\s*" (optional), " " becomes "\s+".
 * Patterns must not put a literal space inside a [character class].
 */
function flex(re: RegExp): RegExp {
  return new RegExp(re.source.replace(/ \?/g, "\\s*").replace(/ /g, "\\s+"), re.flags);
}

const RAW_STAGE_PATTERNS: readonly StagePattern[] = [
  // PAYMENT
  {
    stage: "PAYMENT",
    pattern: /\b(?:send|transfer|pay|deposit|bhej\w*)\s+(?:me\s+|us\s+|the\s+|some\s+)?(?:money|amount|rupees|rs\.?|funds|payment|paise|paisa)\b/i,
    explanation: "They are asking you to send money.",
  },
  {
    stage: "PAYMENT",
    pattern: /\b(?:paise|paisa|rupaye|rupees|money)\s+(?:jaldi\s+|abhi\s+)?(?:bhej\w*|transfer\s+kar\w*|de\s?do|dedo|chahiye)/i,
    explanation: "They are asking you to send money.",
  },
  {
    stage: "PAYMENT",
    pattern: /\b(?:upi|gpay|google pay|phonepe|paytm|bhim)\b/i,
    explanation: "They want a payment through a UPI app.",
  },
  {
    stage: "PAYMENT",
    pattern: /\b(?:otp|one[-\s]?time password|cvv)\b/i,
    explanation: "No real bank, agency or relative needs your OTP.",
  },
  {
    stage: "PAYMENT",
    pattern: /\b(?:upi |atm )?pin\b(?!\s*code)/i,
    explanation: "No real bank, agency or relative needs your PIN.",
  },
  {
    stage: "PAYMENT",
    pattern: /\b(?:anydesk|any desk|team ?viewer|quick ?support|screen ?shar(?:e|ing)|share (?:your|the) screen)\b/i,
    explanation: "Screen-sharing apps let a stranger control your phone.",
  },
  {
    stage: "PAYMENT",
    pattern: /\bgift ?cards?\b/i,
    explanation: "Gift cards are a common way scammers take money.",
  },
  {
    stage: "PAYMENT",
    pattern: /\b(?:safe|secure|safety|verification|rbi) account\b/i,
    explanation: "There is no such thing as a 'safe account'. This is a scam phrase.",
  },
  {
    stage: "PAYMENT",
    pattern: /\bscan (?:this |the )?qr\b|\bqr code\b/i,
    explanation: "Scanning a QR code can send money out of your account.",
  },

  // SECRECY
  {
    stage: "SECRECY",
    pattern: new RegExp(`\\b${DONT} (?:tell|inform) (?:anyone|anybody|your|mom|dad|papa|mummy|family|the police|police)\\b`, "i"),
    explanation: "They want you to keep this secret from people who could help.",
  },
  {
    stage: "SECRECY",
    pattern: new RegExp(`\\b${DONT} (?:call|contact|message) (?:anyone|anybody|your|family|the police|police|anyone else)\\b`, "i"),
    explanation: "They want to stop you from checking with anyone.",
  },
  {
    stage: "SECRECY",
    pattern: /\bkeep (?:this|it) (?:a )?secret\b|\bbetween (?:you and me|us only)\b|\bconfidential\b/i,
    explanation: "They want you to keep this secret.",
  },
  {
    stage: "SECRECY",
    pattern: new RegExp(`\\bstay on (?:the )?(?:video|call|line)\\b|\\b${DONT} (?:hang up|disconnect|cut the call)\\b`, "i"),
    explanation: "They want to keep you on the line so you cannot check.",
  },
  {
    stage: "SECRECY",
    pattern: /\b(?:kisi\s+ko|ko)\s+(?:mat|na|mt|nahi)\s+(?:batana|batao|bolna|kehna)\b/i,
    explanation: "They want you to keep this secret from people who could help.",
  },
  {
    stage: "SECRECY",
    pattern: /\b(?:call|phone)\s+(?:mat|na|mt)\s+(?:karna|karo|kaatna|katna|kaato|rakhna)\b/i,
    explanation: "They want to stop you from hanging up or calling anyone.",
  },

  // AUTHORITY
  {
    stage: "AUTHORITY",
    pattern: /\b(?:police|cbi|customs|rbi|reserve bank|trai|ncb|narcotics bureau|income tax|cyber ?(?:crime|cell)|enforcement directorate)\b/i,
    explanation: "They claim to be from a government agency.",
  },
  {
    stage: "AUTHORITY",
    pattern: /\bED\b/,
    explanation: "They claim to be from a government agency.",
  },
  {
    stage: "AUTHORITY",
    pattern: /\b(?:inspector|officer|commissioner|judge|court|warrant|thana)\b/i,
    explanation: "They claim official authority to pressure you.",
  },
  {
    stage: "AUTHORITY",
    pattern: /\b(?:courier|parcel|fedex|dhl)\b/i,
    explanation: "The 'parcel in your name' story is a common scam opening.",
  },

  // FEAR
  {
    stage: "FEAR",
    pattern: /\b(?:accident|hospital|injured|bleeding|surgery|kidnap\w*)\b/i,
    explanation: "They describe an emergency to scare you.",
  },
  {
    stage: "FEAR",
    pattern: /\b(?:arrest\w*|giraftar\w*|jail|fir|case (?:registered|filed))\b/i,
    explanation: "They threaten arrest or a police case to scare you.",
  },
  {
    stage: "FEAR",
    pattern: /\b(?:drugs?|money laundering)\b/i,
    explanation: "They say something illegal was found to scare you.",
  },
  {
    stage: "FEAR",
    pattern: /\b(?:account|card|sim|number|aadhaar)\s+(?:will be\s+|is\s+|has been\s+|ho jayega\s+)?(?:blocked|suspended|frozen|deactivated|band)\b/i,
    explanation: "They threaten to block your account to scare you.",
  },
  {
    stage: "FEAR",
    pattern: /\b(?:in (?:big )?trouble|mushkil mein|musibat|bachao|please help)\b/i,
    explanation: "They say someone is in trouble to scare you.",
  },

  // URGENCY
  {
    stage: "URGENCY",
    pattern: /\b(?:immediately|right now|urgent(?:ly)?|asap|as soon as possible|quickly|hurry|no time|last chance)\b/i,
    explanation: "They rush you so you do not stop to think.",
  },
  {
    stage: "URGENCY",
    pattern: /\bwithin (?:\d+|one|an|a|two|ten|half an?)\s*(?:minutes?|mins?|hours?|hrs?)\b/i,
    explanation: "They set a deadline so you do not stop to think.",
  },
  {
    stage: "URGENCY",
    pattern: /\b(?:abhi|jaldi|turant|fauran|foran)\b/i,
    explanation: "They rush you so you do not stop to think.",
  },

  // PRETEXT
  {
    stage: "PRETEXT",
    pattern: /\b(?:new number|naya number|save (?:this|my new) number|dusre number se)\b/i,
    explanation: "A 'new number' story is used to explain why the voice or number is unfamiliar.",
  },
  {
    stage: "PRETEXT",
    pattern: /\bphone (?:broke|is broken|got broken|was stolen|got stolen|is lost|kharab|toot gaya|gir gaya|kho gaya)\b/i,
    explanation: "A 'broken phone' story is used to explain an unfamiliar number.",
  },
  {
    stage: "PRETEXT",
    pattern: /\b(?:friend'?s (?:phone|number|mobile)|dost ka (?:phone|number|mobile)|kisi aur ka phone)\b/i,
    explanation: "Calling from 'a friend's phone' explains an unfamiliar number.",
  },

  // Additional Hinglish phrasing and bank impersonation (added; existing patterns above are unchanged)
  {
    stage: "PAYMENT",
    pattern: /\b(?:paise|paisa|rupaye|rupees|money)\s+(?:jaldi\s+|abhi\s+)?(?:daal\w*|dalo|jama\s+kar\w*)/i,
    explanation: "They are asking you to send money.",
  },
  {
    stage: "PAYMENT",
    pattern: /\b(?:is |mere |dusre )?(?:account|khate|khata) (?:mein|me|main) (?:paise |paisa |rupaye )?(?:bhej\w*|daal\w*|dalo|jama kar\w*|transfer kar\w*)/i,
    explanation: "They are asking you to move money into an account they name.",
  },
  {
    stage: "SECRECY",
    pattern: /\bkisi ko bhi (?:mat|na|mt|nahi) (?:batana|batao|bolna|kehna)\b/i,
    explanation: "They want you to keep this secret from people who could help.",
  },
  {
    stage: "SECRECY",
    pattern: /\b(?:call|phone|video(?: call)?) (?:band|cut|disconnect) (?:mat|na|mt) (?:karna|karo)\b/i,
    explanation: "They want to keep you on the line so you cannot check.",
  },
  {
    stage: "AUTHORITY",
    pattern: /\bcalling from (?:your |the )?(?:[a-z]+ )?bank\b|\bbank (?:manager|officer|executive|official|se|ki taraf se)\b|\b(?:sbi|hdfc|icici|axis|pnb|kotak|canara) (?:bank )?(?:se|from|customer care|head office)\b/i,
    explanation: "They claim to be from your bank. Banks never ask for OTP, PIN or transfers on a call.",
  },
  {
    stage: "AUTHORITY",
    pattern: /\bkyc\b/i,
    explanation: "'KYC update' calls are a common bank-impersonation scam.",
  },
  // Demo Lab additions: common phrasings found missing (existing patterns above are unchanged).
  {
    stage: "PAYMENT",
    pattern: /\b(?:send|transfer|pay|deposit)\s+(?:the\s+|this\s+|a\s+|your\s+)?(?:verification|security|refundable|clearance|processing|settlement|penalty)\s+(?:amount|money|fee|deposit|charges?)\b/i,
    explanation: "Paying a 'verification' or 'security' amount is a common scam demand.",
  },
  {
    stage: "PAYMENT",
    pattern: /\b(?:payment|request|collect request)\s+approve\s+kar\w*/i,
    explanation: "Approving a payment request sends money out of your account.",
  },
  {
    stage: "FEAR",
    pattern: /\b(?:identity|aadhaar|aadhar|name|account|number|sim|pan)\s+(?:has been|is|was|have been)\s+(?:linked|connected|involved|used)\s+(?:to|with|in)\s+(?:a\s+|an\s+)?(?:suspicious|illegal|fraudulent|criminal|money laundering)\b/i,
    explanation: "Saying your identity is linked to a crime is a scare tactic used by fake police.",
  },
  // Intelligence 2.0 additions (existing patterns above are unchanged).
  {
    stage: "PAYMENT",
    pattern: /\b(?:verification|processing|registration|clearance|release|security|unlock(?:ing)?|activation) (?:fee|charges?|deposit)\b|\bpay (?:the |a |this )?(?:fee|fine|penalty|charges)\b/i,
    explanation: "Paying a 'fee' to unlock, verify or release something is a common scam.",
  },
  {
    stage: "PAYMENT",
    pattern: /\bcollect request\b|\b(?:accept|approve) (?:the |this |my )?(?:payment )?request\b/i,
    explanation: "Approving a UPI 'collect request' sends money out of your account.",
  },
  {
    stage: "PAYMENT",
    pattern: /\b(?:tell|read|share|give|send|say|forward)(?: me| us)? (?:the |your |that )?(?:verification|security|confirmation) code\b|\b(?:tell|share|give|send|enter|type)(?: me| us)? (?:your |the )?(?:password|net ?banking (?:password|details|login)|banking (?:credentials|details|password)|login (?:details|credentials))\b/i,
    explanation: "Nobody genuine asks you to read out a code or share a password.",
  },
  {
    stage: "PAYMENT",
    pattern: /\b(?:open|click|tap) (?:on )?(?:this |the |that )?link\b|\blink (?:open|khol\w*|par click)\b/i,
    explanation: "Links sent during a call or message often lead to fake payment or login pages.",
  },
  {
    stage: "PAYMENT",
    pattern: /\botp (?:share|bata\w*|bhej\w*|de ?do|dedo|batao|bol\w*)\b/i,
    explanation: "No real bank, agency or relative needs your OTP.",
  },
  {
    stage: "SECRECY",
    pattern: new RegExp(`\\b${DONT} (?:speak|talk) (?:to|with) (?:anyone|anybody|your|family|the police|police|anyone else)\\b|\\bsecret (?:investigation|operation|inquiry|enquiry)\\b|\\bconfidential (?:investigation|matter|case)\\b`, "i"),
    explanation: "They want you to keep this secret from people who could help.",
  },
  {
    stage: "AUTHORITY",
    pattern: /\bgovernment (?:verification|department|officer|official|scheme)\b|\b(?:tax|income tax|telecom|cyber ?crime) department\b|\b(?:i am|i'm|this is) (?:calling )?from (?:the )?(?:police|bank|cyber ?cell|customs|trai)\b/i,
    explanation: "They claim to be from a government department or your bank.",
  },
  {
    stage: "FEAR",
    pattern: /\b(?:account|card|sim|number|aadhaar|connection|pan)\s+(?:will be\s+|is\s+|has been\s+|ho jayega\s+)?(?:disconnected|cancell?ed|closed|seized|terminated)\b|\blegal action\b|\b(?:case|complaint|fir) (?:will be |has been )?(?:filed|registered|lodged)\b/i,
    explanation: "They threaten legal action or disconnection to scare you.",
  },
  {
    stage: "URGENCY",
    pattern: /\bbefore (?:midnight|tonight|the end of (?:the )?day|\d{1,2} ?(?:am|pm))\b|\b(?:by|before) tonight\b|\btoday itself\b|\baaj hi\b|\bact now\b|\bwithin (?:three|five|fifteen|twenty|thirty|few)\s*(?:minutes?|mins?|hours?)\b/i,
    explanation: "They set a deadline so you do not stop to think.",
  },
];

// ---------------------------------------------------------------------------
// Hindi in Devanagari script. Browser speech recognition set to Hindi (hi-IN)
// writes words in Devanagari, often spelling English loanwords that way too
// (for example "ओटीपी" for OTP, "पुलिस" for police).
// JavaScript's \b only understands Latin letters, so these patterns use
// Unicode letter/mark lookarounds as word edges instead.
// ---------------------------------------------------------------------------

/** Nukta letters: written precomposed (फ़) or as base + nukta (फ़), and often without the nukta (फ). */
const NUKTA: Record<string, string> = {
  "\u0958": "\u0915", "\u0959": "\u0916", "\u095A": "\u0917", "\u095B": "\u091C",
  "\u095C": "\u0921", "\u095D": "\u0922", "\u095E": "\u092B", "\u095F": "\u092F",
};

/** Build a Devanagari pattern: optional nukta, flexible spaces and Unicode word edges. */
export function deva(source: string): RegExp {
  let src = source;
  for (const [pre, base] of Object.entries(NUKTA)) src = src.split(pre).join(`${base}\u093C`);
  for (const [pre, base] of Object.entries(NUKTA)) src = src.split(`${base}\u093C`).join(`(?:${base}\u093C?|${pre})`);
  src = src.replace(/ \?/g, "\\s*").replace(/ /g, "\\s+");
  return new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])(?:${src})(?![\\p{L}\\p{M}\\p{N}])`, "iu");
}

/** Common verb endings after a stem: भेज -> भेजो, भेजना, भेजिए, भेजें, भेज दो. */
const ENDING = "[\\p{L}\\p{M}]*";

const DEVANAGARI_STAGE_PATTERNS: readonly StagePattern[] = [
  // PAYMENT
  {
    stage: "PAYMENT",
    pattern: deva(`(?:पैसे|पैसा|रुपये|रुपए|रकम|अमाउंट|पेमेंट) (?:जल्दी |अभी |तुरंत )?(?:भेज${ENDING}|ट्रांसफर कर${ENDING}|डाल${ENDING}|जमा कर${ENDING}|दे दो|दीजिए|चाहिए|कर दो)`),
    explanation: "They are asking you to send money.",
  },
  {
    stage: "PAYMENT",
    pattern: deva(`(?:पैसे |पैसा |रुपये )?(?:इस |मेरे |दूसरे )?(?:खाते|खाता|अकाउंट) में (?:पैसे |पैसा |रुपये )?(?:भेज${ENDING}|डाल${ENDING}|जमा कर${ENDING}|ट्रांसफर कर${ENDING})`),
    explanation: "They are asking you to move money into an account they name.",
  },
  {
    stage: "PAYMENT",
    pattern: deva("यूपीआई|यू पी आई|गूगल पे|फ़ोन ?पे|फ़ोनपे|पेटीएम|भीम"),
    explanation: "They want a payment through a UPI app.",
  },
  {
    stage: "PAYMENT",
    pattern: deva("ओटीपी|ओ टी पी|सीवीवी|वन टाइम पासवर्ड"),
    explanation: "No real bank, agency or relative needs your OTP.",
  },
  {
    stage: "PAYMENT",
    pattern: deva("(?:यूपीआई |एटीएम )?पिन(?! कोड)"),
    explanation: "No real bank, agency or relative needs your PIN.",
  },
  {
    stage: "PAYMENT",
    pattern: deva(`एनीडेस्क|एनी डेस्क|टीम ?व्यूअर|स्क्रीन ?शेयर${ENDING}`),
    explanation: "Screen-sharing apps let a stranger control your phone.",
  },
  {
    stage: "PAYMENT",
    pattern: deva("(?:सेफ|सिक्योर|सुरक्षित) (?:अकाउंट|खाते|खाता)|क्यूआर कोड|गिफ़्ट कार्ड"),
    explanation: "There is no such thing as a 'safe account'. This is a scam phrase.",
  },

  // SECRECY
  {
    stage: "SECRECY",
    pattern: deva(`को (?:भी )?(?:मत|ना|न|नहीं) (?:बता${ENDING}|बोल${ENDING}|कह${ENDING})`),
    explanation: "They want you to keep this secret from people who could help.",
  },
  {
    stage: "SECRECY",
    pattern: deva(`(?:फ़ोन|कॉल|वीडियो कॉल) (?:बंद |कट )?(?:मत|ना|न) (?:काट${ENDING}|रख${ENDING}|कर${ENDING})`),
    explanation: "They want to keep you on the line so you cannot check.",
  },
  {
    stage: "SECRECY",
    pattern: deva(`(?:गुप्त|सीक्रेट) (?:रख${ENDING})|किसी को पता नहीं (?:चलना|चलना चाहिए)`),
    explanation: "They want you to keep this secret.",
  },

  // AUTHORITY
  {
    stage: "AUTHORITY",
    pattern: deva(`पुलिस|सीबीआई|सी बी आई|कस्टम${ENDING}|आरबीआई|रिज़र्व बैंक|ट्राई|इनकम टैक्स|आयकर|साइबर (?:क्राइम|सेल)|ईडी|नारकोटिक्स|एनसीबी`),
    explanation: "They claim to be from a government agency.",
  },
  {
    stage: "AUTHORITY",
    pattern: deva(`इंस्पेक्टर|ऑफिसर|अधिकारी|थाना|थाने|कोर्ट|अदालत|वारंट|जज`),
    explanation: "They claim official authority to pressure you.",
  },
  {
    stage: "AUTHORITY",
    pattern: deva(`कूरियर|कुरियर|पार्सल`),
    explanation: "The 'parcel in your name' story is a common scam opening.",
  },
  {
    stage: "AUTHORITY",
    pattern: deva(`बैंक (?:से|मैनेजर|अधिकारी|ऑफिसर|की तरफ़ से)|केवाईसी|के वाई सी`),
    explanation: "They claim to be from your bank. Banks never ask for OTP, PIN or transfers on a call.",
  },

  // FEAR
  {
    stage: "FEAR",
    pattern: deva(`एक्सीडेंट|दुर्घटना|हॉस्पिटल|अस्पताल|चोट|ख़ून|ऑपरेशन|किडनैप${ENDING}|अपहरण`),
    explanation: "They describe an emergency to scare you.",
  },
  {
    stage: "FEAR",
    pattern: deva(`अरेस्ट${ENDING}|गिरफ़्तार${ENDING}|जेल|एफआईआर|एफ आई आर|केस दर्ज`),
    explanation: "They threaten arrest or a police case to scare you.",
  },
  {
    stage: "FEAR",
    pattern: deva(`ड्रग${ENDING}|मनी लॉन्ड्रिंग|नशीले`),
    explanation: "They say something illegal was found to scare you.",
  },
  {
    stage: "FEAR",
    pattern: deva(`(?:अकाउंट|खाता|कार्ड|सिम|नंबर|आधार) (?:हो जाएगा |हो जायेगा )?(?:बंद|ब्लॉक|फ्रीज़)`),
    explanation: "They threaten to block your account to scare you.",
  },
  {
    stage: "FEAR",
    pattern: deva(`मुसीबत|मुश्किल में|बचाओ|बचा लो`),
    explanation: "They say someone is in trouble to scare you.",
  },

  // URGENCY
  {
    stage: "URGENCY",
    pattern: deva(`अभी|जल्दी|तुरंत|फ़ौरन|इमीडिएटली|अर्जेंट`),
    explanation: "They rush you so you do not stop to think.",
  },
  {
    stage: "URGENCY",
    pattern: deva(`(?:\\d+|एक|दो|पांच|पाँच|दस|आधे) (?:मिनट|घंटे) (?:में|के अंदर)`),
    explanation: "They set a deadline so you do not stop to think.",
  },

  // PRETEXT
  {
    stage: "PRETEXT",
    pattern: deva(`नया नंबर|नए नंबर|दूसरे नंबर`),
    explanation: "A 'new number' story is used to explain why the voice or number is unfamiliar.",
  },
  {
    stage: "PRETEXT",
    pattern: deva(`फ़ोन (?:टूट|ख़राब|गिर|खो|चोरी)${ENDING}`),
    explanation: "A 'broken phone' story is used to explain an unfamiliar number.",
  },
  {
    stage: "PRETEXT",
    pattern: deva(`दोस्त (?:का|के) (?:फ़ोन|नंबर|मोबाइल)`),
    explanation: "Calling from 'a friend's phone' explains an unfamiliar number.",
  },
];

const DEVANAGARI_EXTRA: readonly StagePattern[] = [
  {
    stage: "PAYMENT",
    pattern: deva(`(?:लिंक|link) (?:खोल|ओपन|पर क्लिक)${ENDING}`),
    explanation: "Links sent during a call or message often lead to fake payment or login pages.",
  },
  {
    stage: "PAYMENT",
    pattern: deva(`(?:वेरिफिकेशन|प्रोसेसिंग|रजिस्ट्रेशन) (?:फीस|शुल्क|चार्ज)`),
    explanation: "Paying a 'fee' to unlock, verify or release something is a common scam.",
  },
  {
    stage: "FEAR",
    pattern: deva(`(?:सिम|आधार|खाता|अकाउंट|नंबर) (?:बंद|ब्लॉक|डिस्कनेक्ट)${ENDING}|कानूनी कार्रवाई`),
    explanation: "They threaten to block or disconnect something to scare you.",
  },
  {
    stage: "SECRECY",
    pattern: deva(`(?:फ़ोन|कॉल) (?:मत|न) (?:काट|रख)${ENDING}`),
    explanation: "They want to keep you on the line so you cannot check.",
  },
];

export const STAGE_PATTERNS: readonly StagePattern[] = [
  ...RAW_STAGE_PATTERNS.map((p) => ({ ...p, pattern: flex(p.pattern) })),
  ...DEVANAGARI_STAGE_PATTERNS,
  ...DEVANAGARI_EXTRA,
];

/** Asks for OTP, PIN or screen access. Any match forces at least HIGH. */
export const CREDENTIAL_PATTERNS: readonly RegExp[] = [
  /\b(?:otp|one[-\s]?time password|cvv)\b/i,
  /\b(?:upi |atm )?pin\b(?!\s*code)/i,
  /\b(?:anydesk|any desk|team ?viewer|quick ?support|screen ?shar(?:e|ing)|share (?:your|the) screen)\b/i,
  /\b(?:tell|read|share|give|send|say)(?: me| us)? (?:the |your )?(?:verification|security) code\b|\b(?:tell|share|give|send|enter|type)(?: me| us)? (?:your |the )?(?:password|net ?banking (?:password|details|login)|banking (?:credentials|password))\b/i,
].map(flex).concat([
  deva("ओटीपी|ओ टी पी|सीवीवी|वन टाइम पासवर्ड"),
  deva("(?:यूपीआई |एटीएम )?पिन(?! कोड)"),
  deva("एनीडेस्क|एनी डेस्क|टीम ?व्यूअर|स्क्रीन ?शेयर[\\p{L}\\p{M}]*"),
]);

/** Matches if any of the patterns match. Lets one name cover Latin and Devanagari spellings. */
export type AnyPattern = { test: (text: string) => boolean };
function anyOf(...patterns: RegExp[]): AnyPattern {
  return { test: (text) => patterns.some((p) => p.test(text)) };
}

/** The caller claims to be a relative. */
export const FAMILY_PATTERN: AnyPattern = anyOf(
  /\b(?:papa|mummy|mumma|mom|mother|dad|daddy|father|beta|beti|son|daughter|bhai|bhaiya|didi|sister|brother|nana|nani|dada|dadi|grandson|granddaughter|grandma|grandpa|chacha|mama|mausi)\b/i,
  deva("पापा|पिताजी|मम्मी|माँ|मां|बेटा|बेटी|भाई|भैया|दीदी|बहन|नाना|नानी|दादा|दादी|चाचा|मामा|मौसी"),
);

/** Video call or arrest language, used with AUTHORITY for the digital-arrest combo. */
export const VIDEO_PATTERN: AnyPattern = anyOf(
  flex(/\b(?:video (?:call|calling)|on video|skype|camera on)\b/i),
  deva("वीडियो (?:कॉल|कॉलिंग)|कैमरा (?:ऑन|चालू)"),
);
export const ARREST_PATTERN: AnyPattern = anyOf(
  flex(/\b(?:arrest\w*|giraftar\w*|digital arrest|warrant)\b/i),
  deva("अरेस्ट[\\p{L}\\p{M}]*|गिरफ़्तार[\\p{L}\\p{M}]*|डिजिटल अरेस्ट|वारंट"),
);

/** Replace curly apostrophes with straight ones. Keeps the same length. */
export function toScanText(text: string): string {
  return text.replace(/[‘’]/g, "'");
}
