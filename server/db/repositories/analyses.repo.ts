/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { PoolClient } from 'pg';
import { pool } from '../pool';

const client = (c?: PoolClient) => c ?? pool;

export interface CreateAnalysisInput {
  id: string;
  userId: string;
  title?: string;
  originalMessage: string;
  scenario?: string;
  relationshipContext?: string;
  userGoal?: string;
  extraContext?: string;
  toneSettings: unknown;
  outputJson: unknown;
  targetLanguage?: string;
  isSaved?: boolean;
}

export async function createAnalysis(input: CreateAnalysisInput, c?: PoolClient) {
  const { rows } = await client(c).query(
    `INSERT INTO analyses (id, user_id, title, original_message, scenario, relationship_context, user_goal, extra_context, tone_settings, output_json, target_language, is_saved)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
     RETURNING *`,
    [
      input.id, input.userId, input.title ?? null, input.originalMessage, input.scenario ?? null,
      input.relationshipContext ?? null, input.userGoal ?? null, input.extraContext ?? null,
      JSON.stringify(input.toneSettings ?? {}), JSON.stringify(input.outputJson),
      input.targetLanguage ?? null, input.isSaved ?? false,
    ]
  );
  return rows[0];
}

/** Always scoped by user_id — this IS the authorization boundary, not an afterthought. */
export async function listAnalysesForUser(
  userId: string,
  opts: { savedOnly?: boolean; limit: number; offset: number },
  c?: PoolClient
) {
  const conditions = ['user_id = $1', 'archived = FALSE'];
  const params: unknown[] = [userId];
  if (opts.savedOnly) conditions.push('is_saved = TRUE');

  const { rows } = await client(c).query(
    `SELECT * FROM analyses WHERE ${conditions.join(' AND ')}
     ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, opts.limit, opts.offset]
  );
  return rows;
}

export async function getAnalysisForUser(id: string, userId: string, c?: PoolClient) {
  const { rows } = await client(c).query(
    `SELECT * FROM analyses WHERE id = $1 AND user_id = $2`,
    [id, userId]
  );
  return rows[0] ?? null;
}

export async function deleteAnalysisForUser(id: string, userId: string, c?: PoolClient): Promise<boolean> {
  const { rowCount } = await client(c).query(
    `DELETE FROM analyses WHERE id = $1 AND user_id = $2`,
    [id, userId]
  );
  return (rowCount ?? 0) > 0;
}

export async function setAnalysisSaved(id: string, userId: string, saved: boolean, c?: PoolClient) {
  const { rows } = await client(c).query(
    `UPDATE analyses SET is_saved = $3 WHERE id = $1 AND user_id = $2 RETURNING *`,
    [id, userId, saved]
  );
  return rows[0] ?? null;
}

export async function countAnalysesThisMonthForUser(userId: string, c?: PoolClient): Promise<number> {
  const { rows } = await client(c).query<{ count: string }>(
    `SELECT COUNT(*) FROM analyses WHERE user_id = $1 AND created_at >= date_trunc('month', NOW())`,
    [userId]
  );
  return Number(rows[0].count);
}
