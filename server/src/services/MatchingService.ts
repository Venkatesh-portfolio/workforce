import { query } from '../config/db';
import { MatchResult } from '../types';
import { SettingsService } from './SettingsService';

// Haversine distance in kilometers
function calculateHaversineDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // Earth's radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export class MatchingService {
  /**
   * Calculates the exact match score between a job and a worker using real DB parameters
   */
  static async calculateMatch(
    jobId: string,
    workerId: string
  ): Promise<MatchResult> {
    // 1. Fetch Job with Location and Required Skills
    const jobRes = await query(
      `SELECT j.*, l.latitude, l.longitude, l.name as location_name
       FROM jobs j
       LEFT JOIN locations l ON j.location_id = l.id
       WHERE j.id = $1;`,
      [jobId]
    );
    if (jobRes.rowCount === 0) throw new Error('Job not found for matching.');
    const job = jobRes.rows[0];

    const reqSkillsRes = await query(
      `SELECT skill_id FROM job_requirements WHERE job_id = $1;`,
      [jobId]
    );
    const requiredSkillIds: string[] = reqSkillsRes.rows.map((r) => r.skill_id);

    // 2. Fetch Worker with Location, Skills, and Booking Overlaps
    const workerRes = await query(
      `SELECT w.*, l.latitude, l.longitude, l.name as location_name
       FROM workers w
       LEFT JOIN locations l ON w.location_id = l.id
       WHERE w.user_id = $1;`,
      [workerId]
    );
    if (workerRes.rowCount === 0) throw new Error('Worker not found for matching.');
    const worker = workerRes.rows[0];

    const workerSkillsRes = await query(
      `SELECT skill_id FROM worker_skills WHERE worker_id = $1;`,
      [workerId]
    );
    const workerSkillIds: string[] = workerSkillsRes.rows.map((r) => r.skill_id);

    // A. Skill Score (Weight 0.40)
    let skillScore = 1.0;
    let skillReason = 'Compatible';
    if (requiredSkillIds.length > 0) {
      const matched = workerSkillIds.filter((s) => requiredSkillIds.includes(s));
      skillScore = matched.length / requiredSkillIds.length;
      if (skillScore >= 0.8) skillReason = 'Strong (All/Most skills match)';
      else if (skillScore >= 0.4) skillReason = 'Moderate (Partial match)';
      else skillReason = 'Limited (Skills needed)';
    }

    // B. Location Score (Weight 0.20)
    let locationScore = 1.0;
    let locationReason = 'Nearby';
    if (
      job.latitude != null &&
      job.longitude != null &&
      worker.latitude != null &&
      worker.longitude != null
    ) {
      const distance = calculateHaversineDistance(
        parseFloat(job.latitude),
        parseFloat(job.longitude),
        parseFloat(worker.latitude),
        parseFloat(worker.longitude)
      );

      if (distance <= 0.1) {
        locationScore = 1.0;
        locationReason = 'Same Location (< 1 km)';
      } else if (distance >= 50) {
        locationScore = 0.0;
        locationReason = `Distant (${Math.round(distance)} km)`;
      } else {
        locationScore = Math.max(0, 1.0 - distance / 50);
        locationReason = `Within ${Math.round(distance)} km`;
      }
    } else if (job.location_id && worker.location_id) {
      locationScore = job.location_id === worker.location_id ? 1.0 : 0.3;
      locationReason = job.location_id === worker.location_id ? 'Same Region' : 'Different Region';
    } else {
      locationScore = 0.5;
      locationReason = 'Location Not Specified';
    }

    // C. Availability Score (Weight 0.15)
    let availabilityScore = 1.0;
    let availabilityReason = 'Available';

    if (worker.availability_status === 'UNAVAILABLE' || worker.availability_status === 'OFFLINE') {
      availabilityScore = 0.0;
      availabilityReason = 'Marked Unavailable / Offline';
    } else {
      // Check for overlapping confirmed or active bookings on the job date and time
      const overlapRes = await query(
        `SELECT b.id FROM bookings b
         JOIN jobs j ON b.job_id = j.id
         WHERE b.worker_id = $1
           AND b.status IN ('CONFIRMED', 'ACTIVE')
           AND j.date = $2
           AND NOT (j.end_time <= $3 OR j.start_time >= $4);`,
        [workerId, job.date, job.start_time, job.end_time]
      );

      if (overlapRes.rowCount && overlapRes.rowCount > 0) {
        availabilityScore = 0.0;
        availabilityReason = 'Schedule Conflict (Existing Booking)';
      } else if (worker.availability_status === 'WORKING') {
        // Working currently, but may be available on future job date
        if (job.date > new Date().toISOString().split('T')[0]) {
          availabilityScore = 0.8;
          availabilityReason = 'Working Today, Free on Job Date';
        } else {
          availabilityScore = 0.3;
          availabilityReason = 'Currently Working';
        }
      }
    }

    // D. Wage Score (Weight 0.10)
    const jobWage = parseFloat(job.wage) || 0;
    const workerWage = parseFloat(worker.preferred_wage) || 0;
    let wageScore = 1.0;
    let wageReason = 'Compatible';

    if (workerWage > 0) {
      if (jobWage >= workerWage) {
        wageScore = 1.0;
        wageReason = `Acceptable (Job ₹${jobWage} >= Pref ₹${workerWage})`;
      } else {
        wageScore = Math.min(1.0, jobWage / workerWage);
        wageReason = `Below preferred (₹${jobWage} vs ₹${workerWage})`;
      }
    }

    // E. Experience Score (Weight 0.15)
    const reqExp = parseInt(job.min_experience, 10) || 0;
    const workerExp = parseInt(worker.experience_years, 10) || 0;
    let experienceScore = 1.0;
    let experienceReason = 'Suitable';

    if (reqExp === 0) {
      experienceScore = 1.0;
      experienceReason = `No min required (${workerExp} yrs)`;
    } else if (workerExp >= reqExp) {
      experienceScore = 1.0;
      experienceReason = `Meets requirement (${workerExp} >= ${reqExp} yrs)`;
    } else {
      experienceScore = workerExp / reqExp;
      experienceReason = `Developing (${workerExp} of ${reqExp} yrs)`;
    }

    // Weighted Total Score Calculation (Section 11)
    // Weights are configurable by SUPER_ADMIN (defaults 40/20/15/10/15)
    const w = await SettingsService.get('matching_weights');
    const totalScore =
      skillScore * w.skills +
      locationScore * w.location +
      availabilityScore * w.availability +
      wageScore * w.wage +
      experienceScore * w.experience;

    const totalPercentage = Math.round(totalScore * 100);

    const matchReasons = {
      skills: skillReason,
      location: locationReason,
      availability: availabilityReason,
      wage: wageReason,
      experience: experienceReason,
    };

    // Persist real calculated score into matches table
    await query(
      `INSERT INTO matches (
         job_id, worker_id, skill_score, location_score, availability_score, wage_score, experience_score, total_score, match_reasons
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (job_id, worker_id) DO UPDATE SET
         skill_score = $3,
         location_score = $4,
         availability_score = $5,
         wage_score = $6,
         experience_score = $7,
         total_score = $8,
         match_reasons = $9,
         created_at = NOW();`,
      [
        jobId,
        workerId,
        Math.round(skillScore * 100) / 100,
        Math.round(locationScore * 100) / 100,
        Math.round(availabilityScore * 100) / 100,
        Math.round(wageScore * 100) / 100,
        Math.round(experienceScore * 100) / 100,
        totalPercentage,
        JSON.stringify(matchReasons),
      ]
    );

    return {
      job_id: jobId,
      worker_id: workerId,
      worker_name: worker.name,
      worker_photo: worker.photo_url,
      total_score: totalPercentage,
      skill_score: Math.round(skillScore * 100),
      location_score: Math.round(locationScore * 100),
      availability_score: Math.round(availabilityScore * 100),
      wage_score: Math.round(wageScore * 100),
      experience_score: Math.round(experienceScore * 100),
      match_reasons: matchReasons,
    };
  }

  /**
   * Evaluates all eligible workers for a given job and returns ordered matches
   */
  static async getMatchesForJob(jobId: string): Promise<MatchResult[]> {
    const workersRes = await query(
      `SELECT w.user_id FROM workers w JOIN users u ON u.id = w.user_id WHERE u.status = 'ACTIVE';`
    );
    const results: MatchResult[] = [];

    for (const w of workersRes.rows) {
      const match = await this.calculateMatch(jobId, w.user_id);
      results.push(match);
    }

    // Order by total_score descending
    return results.sort((a, b) => b.total_score - a.total_score);
  }

  /**
   * Evaluates all open/partially_filled jobs for a worker and returns ordered matches
   */
  static async getMatchesForWorker(workerId: string): Promise<any[]> {
    const jobsRes = await query(
      `SELECT j.*, l.name as location_name, e.business_name as employer_name
       FROM jobs j
       LEFT JOIN locations l ON j.location_id = l.id
       LEFT JOIN employers e ON j.employer_id = e.user_id
       WHERE j.status IN ('OPEN', 'PARTIALLY_FILLED')
       ORDER BY j.date ASC;`
    );

    const matches: any[] = [];
    for (const job of jobsRes.rows) {
      const match = await this.calculateMatch(job.id, workerId);
      matches.push({
        ...job,
        match_score: match.total_score,
        match_details: match,
      });
    }

    return matches.sort((a, b) => b.match_score - a.match_score);
  }
}
