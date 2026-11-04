/**
 * AI job description writer.
 * Uses the configured AI provider (Gemini via GEMINI_API_KEY, same provider as AIJobParser).
 * Without a key it returns a clearly labelled template-based fallback — never presented as AI output.
 */
export class JobDescriptionService {
  static async generate(input: {
    title?: string;
    category?: string;
    skills?: string[];
    location?: string;
    wage?: number;
    wage_type?: string;
    workers_needed?: number;
    start_time?: string;
    end_time?: string;
    facilities?: string;
    language?: string;
  }) {
    const title = String(input.title || '').trim().slice(0, 120);
    if (!title) throw new Error('Job title is required to generate a description.');
    const apiKey = process.env.GEMINI_API_KEY;

    if (apiKey) {
      try {
        const prompt = `Write a clear, honest job post description (90-140 words) for an Indian employment marketplace called WORKFORCE.
Use simple language suitable for workers. Do not invent benefits, company facts, or wages beyond what is given. Plain text, no markdown.
Language: ${input.language === 'te' ? 'Telugu' : input.language === 'hi' ? 'Hindi' : 'English'}.
Details: ${JSON.stringify({ ...input, title })}`;
        const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
        const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
        });
        if (resp.ok) {
          const data: any = await resp.json();
          const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
          if (text) return { description: text, source: 'AI', provider: `GEMINI:${model}` };
        }
      } catch {
        // fall through to the labelled fallback
      }
    }

    const parts = [
      `We are hiring ${input.workers_needed || 1} ${title} worker(s)${input.location ? ` in ${input.location}` : ''}.`,
      input.skills?.length ? `Required skills: ${input.skills.join(', ')}.` : '',
      input.start_time && input.end_time ? `Working hours: ${input.start_time} to ${input.end_time}.` : '',
      input.wage ? `Wage: ₹${input.wage} ${String(input.wage_type || 'DAILY').toLowerCase()}.` : '',
      input.facilities ? `Facilities: ${input.facilities}.` : '',
      'Please arrive on time, bring any tools required for the work, and follow site safety instructions. Payment details are agreed in the WORKFORCE work agreement.',
    ];
    return {
      description: parts.filter(Boolean).join(' '),
      source: 'TEMPLATE_FALLBACK',
      provider: 'NONE',
      notice: 'AI provider not configured — this description was generated from a template. Please review before publishing.',
    };
  }
}
