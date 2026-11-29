import type { ContextualizedEvaluation, ContextualizedProfile } from 'inspecjs';
import get from 'lodash/get';
import isNumber from 'lodash/isNumber';
import set from 'lodash/set';
import { createWinstonLogger } from '../logging';
import { calculateCompliance, extractStatusCounts, flattenProfileSummary, renameStatusName, severityTargetsObject } from '../threshold';

/**
* The logger for this command.
 * It uses a Winston logger with the label 'view summary:'.
 * @property {ReturnType<typeof createWinstonLogger>} logger - The logger for this command. It uses a Winston logger with the label 'view summary:'.
 */
const logger: ReturnType<typeof createWinstonLogger> = createWinstonLogger({ module: 'View Summary:' });

/**
Calculates the compliance scores for the provided execution JSONs.
@param execJSONs - An object mapping file paths to their corresponding execution JSONs.
@returns An object containing the calculated compliance scores.
*/
export function calculateComplianceScoresForExecJSONs(execJSONs: Record<string, ContextualizedEvaluation>): Record<string, number[]> {
  logger.verbose('In calculateComplianceScoresForExecJSONs');
  const complianceScores: Record<string, number[]> = {};
  for (const parsedExecJSON of Object.values(execJSONs)) {
    const parsedProfile = parsedExecJSON.contains[0];
    const profileName = parsedProfile.data.name;
    const overallStatusCounts = extractStatusCounts(parsedProfile);
    const overallCompliance = calculateCompliance(overallStatusCounts);
    const existingCompliance = get(complianceScores, profileName) || [];
    existingCompliance.push(overallCompliance);
    const escapedProfileName = profileName.replaceAll('"', String.raw`\"`);
    set(complianceScores, `["${escapedProfileName}"]`, existingCompliance);
  }
  return complianceScores;
}

/**
Calculates the totals for the provided summaries.
@param summaries - The summaries to calculate the totals for.
@returns An object containing the calculated totals.
*/
export function calculateTotalCountsForSummaries(summaries: Record<string, Record<string, Record<string, number>>[]>): Record<string, Record<string, number>> {
  logger.verbose('In calculateTotalCountsForSummaries');
  const totals: Record<string, Record<string, number>> = {};
  for (const [profileName, profileSummaries] of Object.entries(summaries)) {
    const escapedProfileName = profileName.replaceAll('"', String.raw`\"`);
    for (const profileSummary of profileSummaries) {
      const flattened: Record<string, number> = flattenProfileSummary(profileSummary);
      for (const [key, value] of Object.entries(flattened)) {
        const existingValue = get(totals, `${profileName}.${key}`, 0);
        const total = isNumber(existingValue) ? existingValue + value : value;
        set(totals, `["${escapedProfileName}"].${key}`, total);
      }
    }
  }
  return totals;
}

/**
Calculates the severity counts for the provided summary and profile.
@param summary - The summary to calculate the severity counts for.
@param parsedProfile - The profile to use for the calculation.
@returns void - This method does not return anything, it modifies the 'summary' object passed as a parameter.
*/
export function calculateSeverityCounts(summary: Record<string, Record<string, number>>, parsedProfile: ContextualizedProfile) {
  logger.verbose('In calculateComplianceScoresForExecJSONs');
  for (const [severity, severityTargets] of Object.entries(severityTargetsObject)) {
    const severityStatusCounts = extractStatusCounts(parsedProfile, severity);
    for (const severityTarget of severityTargets) {
      const [statusName, , thresholdType] = severityTarget.split('.');
      set(summary, severityTarget.replace(`.${thresholdType}`, ''), get(severityStatusCounts, renameStatusName(statusName)));
    }
  }
}

/**
Calculates the total counts for the provided summary.
@param summary - The summary to calculate the total counts for.
@returns void - This method does not return anything, it modifies the 'summary' object passed as a parameter.
*/
export function calculateTotalCounts(summary: Record<string, Record<string, number>>) {
  logger.verbose('In calculateTotalCounts');
  for (const counts of Object.values(summary)) {
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    counts.total = total;
  }
}

/**
Calculates the summaries for the provided execution JSONs.
@param execJSONs - An object mapping file paths to their corresponding execution JSONs.
@returns An object containing the calculated summaries.
*/
export function calculateSummariesForExecJSONs(execJSONs: Record<string, ContextualizedEvaluation>): Record<string, Record<string, Record<string, number>>[]> {
  logger.verbose('In calculateSummariesForExecJSONs');
  const summaries: Record<string, Record<string, Record<string, number>>[]> = {};
  for (const parsedExecJSON of Object.values(execJSONs)) {
    const summary: Record<string, Record<string, number>> = {};
    const parsedProfile = parsedExecJSON.contains[0];
    const profileName = parsedProfile.data.name;
    calculateSeverityCounts(summary, parsedProfile);
    calculateTotalCounts(summary);
    summaries[profileName] = get(summaries, profileName) || [];
    summaries[profileName].push(summary);
  }
  return summaries;
}
