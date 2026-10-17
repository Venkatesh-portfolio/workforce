import { query, withTransaction } from '../config/db';
import { Job, JobStatus, PaymentFrequency } from '../types';
import { AuditService } from './AuditService';
import { NotificationService } from './NotificationService';

export class JobService {
  static async createJob(
    employerId: string,
    data: {
      title: string;
      category: string;
      description?: string;
      location_id?: string;
      workers_needed: number;
      date: string;
      start_time: string;
      end_time: string;
      wage: number;
      payment_frequency?: PaymentFrequency;
      min_experience?: number;
      closing_at?: string;
      additional_conditions?: string;
      required_skill_ids?: string[];
    }
  ): Promise<Job> {
    if (data.workers_needed <= 0) {
      throw new Error('workers_needed must be greater than 0.');
    }
    if (data.wage < 0) {
      throw new Error('wage cannot be negative.');
    }

    return await withTransaction(async (client) => {
      const jobRes = await client.query(
        `INSERT INTO jobs (
           employer_id, title, category, description, location_id,
           workers_needed, workers_confirmed, date, start_time, end_time,
           wage, payment_frequency, min_experience, closing_at, additional_conditions, status
         ) VALUES ($1, $2, $3, $4, $5, $6, 0, $7, $8, $9, $10, $11, $12, $13, $14, 'OPEN')
         RETURNING *;`,
        [
          employerId,
          data.title,
          data.category,
          data.description || null,
          data.location_id || null,
          data.workers_needed,
          data.date,
          data.start_time,
          data.end_time,
          data.wage,
          data.payment_frequency || 'DAILY',
          data.min_experience || 0,
          data.closing_at || null,
          data.additional_conditions || null,
        ]
      );
      const job: Job = jobRes.rows[0];

      // Add skill requirements
      if (data.required_skill_ids && data.required_skill_ids.length > 0) {
        for (const skillId of data.required_skill_ids) {
          await client.query(
            `INSERT INTO job_requirements (job_id, skill_id)
             VALUES ($1, $2)
             ON CONFLICT DO NOTHING;`,
            [job.id, skillId]
          );
        }
      }

      await AuditService.log('JOB_CREATED', employerId, job.id, {
        title: job.title,
        workers_needed: job.workers_needed,
        wage: job.wage,
      });

      return job;
    });
  }

  static async getJobs(filters: {
    category?: string;
    location_id?: string;
    skill_id?: string;
    min_wage?: number;
    date?: string;
    status?: string;
    employer_id?: string;
  }): Promise<Job[]> {
    let sql = `
      SELECT j.*, l.name as location_name, e.business_name as employer_name,
        COALESCE(json_agg(json_build_object('id', s.id, 'name', s.name)) FILTER (WHERE s.id IS NOT NULL), '[]') as required_skills
      FROM jobs j
      LEFT JOIN locations l ON j.location_id = l.id
      LEFT JOIN employers e ON j.employer_id = e.user_id
      LEFT JOIN job_requirements jr ON j.id = jr.job_id
      LEFT JOIN skills s ON jr.skill_id = s.id
      WHERE 1=1
    `;
    const params: any[] = [];
    let pIdx = 1;

    if (filters.status) {
      sql += ` AND j.status = $${pIdx++}`;
      params.push(filters.status);
    } else {
      // By default for public browsing, only OPEN and PARTIALLY_FILLED that have not expired
      if (!filters.employer_id) {
        sql += ` AND j.status IN ('OPEN', 'PARTIALLY_FILLED')`;
        sql += ` AND (j.closing_at IS NULL OR j.closing_at > NOW())`;
        sql += ` AND j.date >= CURRENT_DATE`;
      }
    }

    if (filters.employer_id) {
      sql += ` AND j.employer_id = $${pIdx++}`;
      params.push(filters.employer_id);
    }

    if (filters.category) {
      sql += ` AND j.category = $${pIdx++}`;
      params.push(filters.category);
    }

    if (filters.location_id) {
      sql += ` AND j.location_id = $${pIdx++}`;
      params.push(filters.location_id);
    }

    if (filters.min_wage != null) {
      sql += ` AND j.wage >= $${pIdx++}`;
      params.push(filters.min_wage);
    }

    if (filters.date) {
      sql += ` AND j.date = $${pIdx++}`;
      params.push(filters.date);
    }

    sql += ` GROUP BY j.id, l.name, e.business_name ORDER BY j.date ASC, j.created_at DESC;`;

    const res = await query(sql, params);
    return res.rows;
  }

  static async getJobById(jobId: string): Promise<Job> {
    const sql = `
      SELECT j.*, l.name as location_name, e.business_name as employer_name,
        COALESCE(json_agg(json_build_object('id', s.id, 'name', s.name)) FILTER (WHERE s.id IS NOT NULL), '[]') as required_skills
      FROM jobs j
      LEFT JOIN locations l ON j.location_id = l.id
      LEFT JOIN employers e ON j.employer_id = e.user_id
      LEFT JOIN job_requirements jr ON j.id = jr.job_id
      LEFT JOIN skills s ON jr.skill_id = s.id
      WHERE j.id = $1
      GROUP BY j.id, l.name, e.business_name;
    `;
    const res = await query(sql, [jobId]);
    if (res.rowCount === 0) throw new Error('Job not found.');
    return res.rows[0];
  }

  static async updateJob(
    jobId: string,
    employerId: string,
    data: {
      title?: string;
      category?: string;
      description?: string;
      location_id?: string;
      workers_needed?: number;
      date?: string;
      start_time?: string;
      end_time?: string;
      wage?: number;
      payment_frequency?: PaymentFrequency;
      min_experience?: number;
      closing_at?: string;
      additional_conditions?: string;
      required_skill_ids?: string[];
    }
  ): Promise<Job> {
    return await withTransaction(async (client) => {
      const check = await client.query(
        'SELECT * FROM jobs WHERE id = $1 FOR UPDATE;',
        [jobId]
      );
      if (check.rowCount === 0) throw new Error('Job not found.');
      const existing = check.rows[0];

      if (existing.employer_id !== employerId) {
        throw new Error('Not authorized to edit this job.');
      }
      if (['COMPLETED', 'CANCELLED'].includes(existing.status)) {
        throw new Error(`Cannot edit a job in '${existing.status}' status.`);
      }

      if (data.workers_needed !== undefined) {
        if (data.workers_needed <= 0) {
          throw new Error('workers_needed must be greater than 0.');
        }
        if (data.workers_needed < existing.workers_confirmed) {
          throw new Error(
            `Cannot reduce workers needed below already confirmed workers count (${existing.workers_confirmed}).`
          );
        }
      }

      if (data.wage !== undefined && data.wage < 0) {
        throw new Error('wage cannot be negative.');
      }

      const updated = await client.query(
        `UPDATE jobs
         SET title = COALESCE($1, title),
             category = COALESCE($2, category),
             description = COALESCE($3, description),
             location_id = COALESCE($4, location_id),
             workers_needed = COALESCE($5, workers_needed),
             date = COALESCE($6, date),
             start_time = COALESCE($7, start_time),
             end_time = COALESCE($8, end_time),
             wage = COALESCE($9, wage),
             payment_frequency = COALESCE($10, payment_frequency),
             min_experience = COALESCE($11, min_experience),
             closing_at = COALESCE($12, closing_at),
             additional_conditions = COALESCE($13, additional_conditions),
             updated_at = NOW()
         WHERE id = $14
         RETURNING *;`,
        [
          data.title,
          data.category,
          data.description,
          data.location_id,
          data.workers_needed,
          data.date,
          data.start_time,
          data.end_time,
          data.wage,
          data.payment_frequency,
          data.min_experience,
          data.closing_at,
          data.additional_conditions,
          jobId,
        ]
      );

      // Update skill requirements if specified
      if (data.required_skill_ids !== undefined) {
        await client.query('DELETE FROM job_requirements WHERE job_id = $1;', [jobId]);
        for (const skillId of data.required_skill_ids) {
          await client.query(
            'INSERT INTO job_requirements (job_id, skill_id) VALUES ($1, $2) ON CONFLICT DO NOTHING;',
            [jobId, skillId]
          );
        }
      }

      await AuditService.log('JOB_UPDATED', employerId, jobId, {
        title: updated.rows[0].title,
        wage: updated.rows[0].wage,
        workers_needed: updated.rows[0].workers_needed,
      });

      return updated.rows[0];
    });
  }

  static async cancelJob(jobId: string, employerId: string) {
    return await withTransaction(async (client) => {
      const check = await client.query(
        'SELECT id, employer_id, status FROM jobs WHERE id = $1 FOR UPDATE;',
        [jobId]
      );
      if (check.rowCount === 0) throw new Error('Job not found.');
      if (check.rows[0].employer_id !== employerId) {
        throw new Error('Not authorized to cancel this job.');
      }
      if (['COMPLETED', 'CANCELLED'].includes(check.rows[0].status)) {
        throw new Error(`Cannot cancel a job with status ${check.rows[0].status}.`);
      }

      await client.query(`UPDATE jobs SET status = 'CANCELLED' WHERE id = $1;`, [jobId]);

      // Cancel open offers and bookings
      await client.query(`UPDATE job_offers SET status = 'CANCELLED' WHERE job_id = $1 AND status = 'PENDING';`, [jobId]);
      await client.query(`UPDATE bookings SET status = 'CANCELLED' WHERE job_id = $1 AND status = 'CONFIRMED';`, [jobId]);

      await AuditService.log('JOB_CANCELLED', employerId, jobId, { status: 'CANCELLED' });
      return { success: true, message: 'Job cancelled successfully.' };
    });
  }
}
