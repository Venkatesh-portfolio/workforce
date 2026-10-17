export interface JobPromptData {
  title: string;
  category: string;
  locationName: string;
  distanceKm?: number;
  wage: number;
  paymentFrequency: string;
  date: string;
  startTime: string;
  endTime: string;
  employerName: string;
}

export const VoiceTemplates = {
  greetingNotRegistered(lang: 'en' | 'te' | 'hi' = 'en'): string {
    switch (lang) {
      case 'te':
        return 'వర్క్‌ఫోర్స్‌కు స్వాగతం. ఈ ఫోన్ నంబర్ నమోదు కాలేదు. దయచేసి వాయిస్ యాక్సెస్ ఉపయోగించే ముందు మీ నంబర్‌ను వర్క్‌ఫోర్స్‌లో నమోదు చేసుకోండి. ధన్యవాదాలు.';
      case 'hi':
        return 'वर्कफ़ोर्स में आपका स्वागत है। यह फ़ोन नंबर पंजीकृत नहीं है। कृपया वॉइस एक्सेस का उपयोग करने से पहले अपना नंबर वर्कफ़ोర్స్ में पंजीकृत करें। धन्यवाद।';
      default:
        return 'Welcome to WORKFORCE. This phone number is not registered. Please register your phone number with WORKFORCE before using Voice Access. Goodbye.';
    }
  },

  pinPrompt(workerName: string, lang: 'en' | 'te' | 'hi' = 'en'): string {
    switch (lang) {
      case 'te':
        return `నమస్కారం ${workerName}. దయచేసి ధృవీకరణ కోసం మీ 4 అంకెల వర్క్‌ఫోర్స్ వాయిస్ పిన్ నమోదు చేయండి.`;
      case 'hi':
        return `नमस्ते ${workerName}। कृपया सत्यापन के लिए अपना 4 अंकों का वर्कफ़ोर्स वॉइस पिन दर्ज करें।`;
      default:
        return `Hello ${workerName}. Please enter your 4-digit WORKFORCE Voice PIN to continue.`;
    }
  },

  pinInvalid(lang: 'en' | 'te' | 'hi' = 'en'): string {
    switch (lang) {
      case 'te':
        return 'తప్పు పిన్ నమోదు చేయబడింది. దయచేసి మళ్ళీ ప్రయత్నించండి.';
      case 'hi':
        return 'गलत पिन दर्ज किया गया। कृपया पुनः प्रयास करें।';
      default:
        return 'Incorrect PIN entered. Please try again.';
    }
  },

  noJobsAvailable(workerName: string, lang: 'en' | 'te' | 'hi' = 'en'): string {
    switch (lang) {
      case 'te':
        return `నమస్కారం ${workerName}. ప్రస్తుతానికి మీ ప్రాంతంలో మీ నైపుణ్యాలకు సరిపోయే కొత్త పనులు లేవు. దయచేసి తర్వాత మళ్ళీ కాల్ చేయండి. ధన్యవాదాలు.`;
      case 'hi':
        return `नमस्ते ${workerName}। वर्तमान में आपके क्षेत्र में आपकी प्रोफ़ाइल के लिए कोई नया काम उपलब्ध नहीं है। कृपया बाद में पुनः कॉल करें। धन्यवाद।`;
      default:
        return `Hello ${workerName}. We currently do not have open jobs matching your profile in your area. Please check back later. Thank you for calling WORKFORCE.`;
    }
  },

  presentJob(
    workerName: string,
    job: JobPromptData,
    queueIndex: number,
    totalInQueue: number,
    lang: 'en' | 'te' | 'hi' = 'en'
  ): { text: string; dtmfOptions: Array<{ key: string; label: string; action: string }> } {
    const distText =
      job.distanceKm != null && job.distanceKm > 0
        ? ` (సుమారు ${job.distanceKm.toFixed(1)} కి.మీ దూరం)`
        : '';
    const distTextEn =
      job.distanceKm != null && job.distanceKm > 0
        ? ` (${job.distanceKm.toFixed(1)} km away)`
        : '';
    const distTextHi =
      job.distanceKm != null && job.distanceKm > 0
        ? ` (लगभग ${job.distanceKm.toFixed(1)} किमी दूर)`
        : '';

    let text = '';
    const dtmfOptions = [
      { key: '1', label: 'Accept', action: 'ACCEPT' },
      { key: '2', label: 'Reject', action: 'REJECT' },
    ];

    if (totalInQueue > 1 && queueIndex < totalInQueue - 1) {
      dtmfOptions.push({ key: '3', label: 'Next Job', action: 'NEXT' });
    }

    dtmfOptions.push({ key: '9', label: 'Repeat', action: 'REPEAT' });
    dtmfOptions.push({ key: '0', label: 'End Call', action: 'END' });

    switch (lang) {
      case 'te':
        text = `నమస్కారం ${workerName}. వర్క్‌ఫోర్స్ వద్ద మీ కోసం పని అవకాశం ఉంది. పని: ${job.title}. ప్రాంతం: ${job.locationName}${distText}. వేతనం: రోజుకు ₹${job.wage}. సమయం: ${job.startTime} నుండి ${job.endTime} వరకు. ఈ పనిని అంగీకరించడానికి 1 నొక్కండి. తిరస్కరించడానికి 2 నొక్కండి. ${totalInQueue > 1 && queueIndex < totalInQueue - 1 ? 'తదుపరి పని కోసం 3 నొక్కండి. ' : ''}మళ్ళీ వినడానికి 9 నొక్కండి. కాల్ ముగించడానికి 0 నొక్కండి.`;
        break;
      case 'hi':
        text = `नमस्ते ${workerName}। वर्कफ़ोर्स पर आपके लिए काम का अवसर है। काम: ${job.title}। स्थान: ${job.locationName}${distTextHi}। मजदूरी: ₹${job.wage} प्रति दिन। समय: ${job.startTime} से ${job.endTime} तक। इस काम को स्वीकार करने के लिए 1 दबाएं। अस्वीकार करने के लिए 2 दबाएं। ${totalInQueue > 1 && queueIndex < totalInQueue - 1 ? 'अगले काम के लिए 3 दबाएं। ' : ''}दोहराने के लिए 9 दबाएं। कॉल समाप्त करने के लिए 0 दबाएं।`;
        break;
      default:
        text = `Hello ${workerName}. This is WORKFORCE. We found a work opportunity for you. Job: ${job.title}. Location: ${job.locationName}${distTextEn}. Wage: ₹${job.wage} per day. Working time: ${job.startTime} to ${job.endTime}. Press 1 to accept. Press 2 to reject. ${totalInQueue > 1 && queueIndex < totalInQueue - 1 ? 'Press 3 for next job. ' : ''}Press 9 to repeat. Press 0 to end call.`;
        break;
    }

    return { text, dtmfOptions };
  },

  bookingConfirmed(
    job: JobPromptData,
    lang: 'en' | 'te' | 'hi' = 'en'
  ): { text: string; dtmfOptions: Array<{ key: string; label: string; action: string }> } {
    const dtmfOptions = [
      { key: '1', label: 'Repeat Location', action: 'REPEAT_LOC' },
      { key: '2', label: 'Repeat Start Time', action: 'REPEAT_TIME' },
      { key: '3', label: 'Repeat Wage', action: 'REPEAT_WAGE' },
      { key: '0', label: 'End Call', action: 'END' },
    ];

    let text = '';
    switch (lang) {
      case 'te':
        text = `మీ పని బుకింగ్ విజయవంతంగా ధృవీకరించబడింది! ప్రాంతం: ${job.locationName}. తేదీ: ${job.date}. ప్రారంభ సమయం: ఉదయం ${job.startTime}. వేతనం: ₹${job.wage}. దయచేసి సమయానికి హాజరుకాండి. ప్రాంతం వివరాల కోసం 1, సమయం కోసం 2, వేతనం కోసం 3, ముగించడానికి 0 నొక్కండి.`;
        break;
      case 'hi':
        text = `आपकी बुकिंग सफलतापूर्वक पुष्ट हो गई है! स्थान: ${job.locationName}। दिनांक: ${job.date}। प्रारंभ समय: ${job.startTime}। मजदूरी: ₹${job.wage}। कृपया समय पर रिपोर्ट करें। स्थान दोहराने के लिए 1, समय के लिए 2, मजदूरी के लिए 3, कॉल समाप्त करने के लिए 0 दबाएं।`;
        break;
      default:
        text = `Your work booking is confirmed! Location: ${job.locationName}. Date: ${job.date}. Start time: ${job.startTime}. Wage: ₹${job.wage} per day. Please report on time. Press 1 to repeat location, 2 to repeat start time, 3 to repeat wage, or 0 to end call.`;
        break;
    }

    return { text, dtmfOptions };
  },

  jobJustFilled(lang: 'en' | 'te' | 'hi' = 'en'): string {
    switch (lang) {
      case 'te':
        return 'క్షమించండి. ఈ పని స్లాట్ ఇప్పుడే మరొక పనివారి ద్వారా భర్తీ చేయబడింది. దయచేసి మరొక పని ప్రయత్నించండి.';
      case 'hi':
        return 'क्षमा करें। यह काम किसी अन्य कामगार द्वारा अभी भर लिया गया है। कृपया कोई अन्य काम चुनें।';
      default:
        return 'Sorry. This work has just been filled by another worker. Please try another work opportunity.';
    }
  },

  offerExpired(lang: 'en' | 'te' | 'hi' = 'en'): string {
    switch (lang) {
      case 'te':
        return 'క్షమించండి. ఈ పని ఆఫర్ సమయం ముగిసింది.';
      case 'hi':
        return 'क्षमा करें। इस काम के प्रस्ताव की अवधि समाप्त हो चुकी है।';
      default:
        return 'Sorry. This work opportunity is no longer available.';
    }
  },

  outboundOfferPrompt(
    workerName: string,
    employerName: string,
    job: JobPromptData,
    lang: 'en' | 'te' | 'hi' = 'en'
  ): { text: string; dtmfOptions: Array<{ key: string; label: string; action: string }> } {
    const dtmfOptions = [
      { key: '1', label: 'Accept', action: 'ACCEPT' },
      { key: '2', label: 'Reject', action: 'REJECT' },
      { key: '9', label: 'Repeat', action: 'REPEAT' },
      { key: '0', label: 'End Call', action: 'END' },
    ];

    let text = '';
    switch (lang) {
      case 'te':
        text = `నమస్కారం ${workerName}. ${employerName} నుండి మీకు వర్క్‌ఫోర్స్ ద్వారా కొత్త ఉద్యోగ ప్రతిపాదన వచ్చింది. పని: ${job.title}. ప్రాంతం: ${job.locationName}. వేతనం: రోజుకు ₹${job.wage}. సమయం: ${job.startTime} నుండి ${job.endTime} వరకు. అంగీకరించడానికి 1 నొక్కండి. తిరస్కరించడానికి 2 నొక్కండి. మళ్ళీ వినడానికి 9 నొక్కండి. కాల్ ముగించడానికి 0 నొక్కండి.`;
        break;
      case 'hi':
        text = `नमस्ते ${workerName}। ${employerName} की ओर से वर्कफ़ोर्स के माध्यम से आपके लिए नया काम का प्रस्ताव है। काम: ${job.title}। स्थान: ${job.locationName}। मजदूरी: ₹${job.wage} प्रति दिन। समय: ${job.startTime} से ${job.endTime} तक। स्वीकार करने के लिए 1 दबाएं। अस्वीकार करने के लिए 2 दबाएं। दोहराने के लिए 9 दबाएं। कॉल समाप्त करने के लिए 0 दबाएं।`;
        break;
      default:
        text = `Hello ${workerName}. WORKFORCE is calling you with a new job offer from ${employerName}. Job: ${job.title}. Location: ${job.locationName}. Wage: ₹${job.wage} per day. Working time: ${job.startTime} to ${job.endTime}. Press 1 to accept this job. Press 2 to reject. Press 9 to repeat. Press 0 to end call.`;
        break;
    }

    return { text, dtmfOptions };
  },

  callEnded(lang: 'en' | 'te' | 'hi' = 'en'): string {
    switch (lang) {
      case 'te':
        return 'వర్క్‌ఫోర్స్‌ను ఉపయోగించినందుకు ధన్యవాదాలు. సెలవు.';
      case 'hi':
        return 'वर्कफ़ोर्स का उपयोग करने के लिए धन्यवाद। नमस्ते।';
      default:
        return 'Thank you for using WORKFORCE. Goodbye.';
    }
  },
};
