import { query } from '../config/db';

export interface ParsedJobData {
  title: string;
  category: string;
  skills: string[];
  workers_needed: number;
  location_name: string;
  location_id?: string;
  date: string;
  start_time: string;
  end_time: string;
  wage: number;
  payment_frequency: 'DAILY' | 'HOURLY' | 'TOTAL';
  min_experience: number;
  description: string;
  parser_mode: 'AI IMPLEMENTED' | 'RULE-BASED FALLBACK';
  raw_input: string;
}

export class AIJobParser {
  /**
   * Parses natural language job descriptions into structured parameters
   */
  static async parse(naturalLanguageText: string): Promise<ParsedJobData> {
    const text = naturalLanguageText.trim();
    const apiKey = process.env.GEMINI_API_KEY;

    // Check if Gemini API is configured and can be used
    if (apiKey && apiKey.trim().length > 0 && process.env.AI_PROVIDER === 'gemini') {
      try {
        return await this.parseWithGemini(text, apiKey);
      } catch (err) {
        console.warn('[AIJobParser] Gemini API failed, switching to rule-based fallback:', err);
      }
    }

    // Default: High-accuracy Rule-Based Fallback
    return await this.parseRuleBased(text);
  }

  private static async parseRuleBased(text: string): Promise<ParsedJobData> {
    const lower = text.toLowerCase();

    // 1. Extract Workers Needed
    let workersNeeded = 1;
    const countMatch = lower.match(
      /(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(workers?|helpers?|laborers?|labourers?|people|electricians?|plumbers?|painters?)/i
    );
    if (countMatch) {
      const word = countMatch[1].toLowerCase();
      const wordToNum: Record<string, number> = {
        one: 1,
        two: 2,
        three: 3,
        four: 4,
        five: 5,
        six: 6,
        seven: 7,
        eight: 8,
        nine: 9,
        ten: 10,
      };
      workersNeeded = wordToNum[word] || parseInt(word, 10) || 1;
    }

    // 2. Extract Wage
    let wage = 600;
    let paymentFrequency: 'DAILY' | 'HOURLY' | 'TOTAL' = 'DAILY';
    const wageMatch = lower.match(
      /(?:rs\.?|inr|₹|pay\s+(?:is\s+)?|wage\s+(?:is\s+)?)\s*(\d+(?:,\d+)?)/i
    ) || lower.match(/(\d+(?:,\d+)?)\s*(?:rupees|rs|\/-|\s*per\s*(?:day|hr|hour))/i);

    if (wageMatch) {
      wage = parseFloat(wageMatch[1].replace(/,/g, ''));
    }

    if (lower.includes('per hour') || lower.includes('/hr') || lower.includes('/hour')) {
      paymentFrequency = 'HOURLY';
    } else if (lower.includes('total') || lower.includes('fixed')) {
      paymentFrequency = 'TOTAL';
    }

    // 3. Extract Location
    const locationsRes = await query(`SELECT id, name FROM locations;`);
    let matchedLocation = locationsRes.rows.find((l) =>
      lower.includes(l.name.toLowerCase())
    );

    // 4. Extract Category & Skills
    const skillsRes = await query(`SELECT id, name, category FROM skills;`);
    const matchedSkills = skillsRes.rows.filter((s) =>
      lower.includes(s.name.toLowerCase())
    );

    let category = 'General Labor';
    let title = 'General Worker Required';
    const skillsList: string[] = [];

    if (matchedSkills.length > 0) {
      category = matchedSkills[0].category;
      title = `${matchedSkills[0].name} Specialist / Helper`;
      matchedSkills.forEach((s) => skillsList.push(s.name));
    } else if (lower.includes('construct') || lower.includes('brick') || lower.includes('cement')) {
      category = 'Construction';
      title = 'Construction Helper Required';
      skillsList.push('Construction');
    } else if (lower.includes('plumb') || lower.includes('pipe')) {
      category = 'Plumbing';
      title = 'Plumber Required';
      skillsList.push('Plumbing');
    } else if (lower.includes('electr') || lower.includes('wire') || lower.includes('switch')) {
      category = 'Electrical';
      title = 'Electrician Required';
      skillsList.push('Electrical');
    } else if (lower.includes('cook') || lower.includes('food')) {
      category = 'Household & Hospitality';
      title = 'Cook / Kitchen Helper';
      skillsList.push('Cooking');
    } else if (lower.includes('clean') || lower.includes('domestic') || lower.includes('house help')) {
      category = 'Household';
      title = 'Domestic Help / Cleaner';
      skillsList.push('Cleaning', 'Domestic Help');
    } else if (lower.includes('farm') || lower.includes('crop') || lower.includes('harvest')) {
      category = 'Agriculture';
      title = 'Farm Labor Required';
      skillsList.push('Farm Labor');
    }

    // 5. Extract Date
    const targetDate = new Date();
    if (lower.includes('tomorrow')) {
      targetDate.setDate(targetDate.getDate() + 1);
    } else if (lower.includes('day after tomorrow')) {
      targetDate.setDate(targetDate.getDate() + 2);
    } else if (lower.includes('today')) {
      // today
    } else {
      // default tomorrow for planned gigs
      targetDate.setDate(targetDate.getDate() + 1);
    }
    const dateStr = targetDate.toISOString().split('T')[0];

    // 6. Experience
    let minExperience = 0;
    const expMatch = lower.match(/(\d+)\s*(?:years?|yrs?)\s*(?:of\s*)?exp/i);
    if (expMatch) {
      minExperience = parseInt(expMatch[1], 10);
    }

    return {
      title,
      category,
      skills: skillsList,
      workers_needed: workersNeeded,
      location_name: matchedLocation ? matchedLocation.name : 'Karimnagar',
      location_id: matchedLocation ? matchedLocation.id : undefined,
      date: dateStr,
      start_time: '08:30',
      end_time: '17:30',
      wage,
      payment_frequency: paymentFrequency,
      min_experience: minExperience,
      description: text,
      parser_mode: 'RULE-BASED FALLBACK',
      raw_input: text,
    };
  }

  private static async parseWithGemini(
    text: string,
    apiKey: string
  ): Promise<ParsedJobData> {
    const locationsRes = await query(`SELECT id, name FROM locations;`);
    const availableLocations = locationsRes.rows.map((r) => r.name).join(', ');

    const prompt = `
You are an expert workforce job parser in India. Extract structured job posting details from this text:
"${text}"

Return JSON matching this schema:
{
  "title": string,
  "category": string,
  "skills": string[],
  "workers_needed": number,
  "location_name": string (must match one of: ${availableLocations} if possible),
  "date": "YYYY-MM-DD" (relative to today ${new Date().toISOString().split('T')[0]}),
  "start_time": "HH:MM",
  "end_time": "HH:MM",
  "wage": number,
  "payment_frequency": "DAILY" | "HOURLY" | "TOTAL",
  "min_experience": number,
  "description": string
}
`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      }
    );

    if (!response.ok) {
      throw new Error(`Gemini API error: ${response.statusText}`);
    }

    const jsonRes: any = await response.json();
    const parsedText = jsonRes.candidates?.[0]?.content?.parts?.[0]?.text;
    const parsed = JSON.parse(parsedText);

    let locationId: string | undefined;
    if (parsed.location_name) {
      const locMatch = locationsRes.rows.find(
        (l) => l.name.toLowerCase() === parsed.location_name.toLowerCase()
      );
      if (locMatch) locationId = locMatch.id;
    }

    return {
      ...parsed,
      location_id: locationId,
      parser_mode: 'AI IMPLEMENTED',
      raw_input: text,
    };
  }
}
