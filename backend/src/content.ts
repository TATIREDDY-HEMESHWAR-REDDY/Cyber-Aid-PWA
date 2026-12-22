// Awareness lessons shown in the Learn hub.
export const LESSONS = [
  {
    id: 1,
    title: 'Recognise phishing',
    content: 'Banks and government offices never ask for your OTP, PIN or password. Check the sender and the full link before tapping, and be suspicious of messages that create urgency.',
    tip: 'If unsure, call the cybercrime helpline 1930.',
  },
  {
    id: 2,
    title: 'UPI and QR code safety',
    content: 'You never need to scan a QR code or enter your UPI PIN to receive money. Verify the UPI handle before paying and use only official apps.',
    tip: 'A request to "scan to receive" is always a scam.',
  },
  {
    id: 3,
    title: 'Harassment and stalking',
    content: 'Save evidence (screenshots with dates, links, usernames) before blocking. Report the account on the platform and file a complaint.',
    tip: 'Women helpline: 181. National portal: cybercrime.gov.in',
  },
  {
    id: 4,
    title: 'Fake customer care numbers',
    content: 'Scammers post fake helpline numbers in search results and ask you to install screen-sharing apps. Get support numbers only from the official app or website.',
    tip: 'Never install AnyDesk or TeamViewer because a caller asked you to.',
  },
]

// Rule-based helpbot intents (English and Hinglish answers).
export const INTENTS = [
  { k: /refund|money|freeze|paid|lost/i, en: 'If you paid a fraudster, call 1930 immediately. Fast reporting gives the best chance of the money being frozen. Then file on cybercrime.gov.in or use the Report wizard here.', hi: 'Agar paise chale gaye, turant 1930 par call karein aur cybercrime.gov.in par complaint dalein.' },
  { k: /how long|timeline|time|status/i, en: 'Typical progress: Received, FIR filed, then funds frozen or under investigation. You can follow each step on the Track page.', hi: 'Aam taur par: Received, FIR filed, phir Funds frozen ya Investigation. Track page par dekhein.' },
  { k: /harass|bully|stalk|threat/i, en: 'Save evidence, block the person, and report the account. You can also call the women helpline 181.', hi: 'Saboot bachayein, block karein, aur complaint dalein. Mahila helpline 181 se madad lein.' },
  { k: /otp|password|pin/i, en: 'Never share an OTP, PIN or password with anyone, even someone claiming to be from your bank or from CyberAid.', hi: 'OTP, PIN ya password kisi ke saath share na karein.' },
  { k: /report|complaint|file/i, en: 'Use the Report wizard: choose the incident type, add details or a screenshot, and submit. You get a tracking ID straight away.', hi: 'Report wizard ka upyog karein, details bharein aur submit karein. Tracking ID turant milega.' },
]
export const FALLBACK = {
  en: 'Sorry, I did not get that. Try asking about refunds, reporting, timelines, OTPs or harassment.',
  hi: 'Maaf kijiye, samajh nahi aaya. Refund, report, timeline, OTP ya harassment ke baare mein poochiye.',
}
