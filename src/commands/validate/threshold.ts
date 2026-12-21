import fs from 'fs';
import { Flags } from '@oclif/core';
import { convertFileContextual, type ContextualizedProfile } from 'inspecjs';
import get from 'lodash/get';
import isNumber from 'lodash/isNumber';
import isString from 'lodash/isString';
import set from 'lodash/set';
import YAML from 'yaml';
import type { ThresholdValues } from '../../types/threshold';
import { BaseCommand } from '../../utils/oclif/base_command';
import {
  calculateCompliance,
  exitNonZeroIfTrue,
  extractStatusCounts,
  getControlIdMap,
  renameStatusName,
  severityTargetsObject,
  statusSeverityPaths,
  totalMax,
  totalMin,
  unflattenThreshold,
} from '../../utils/threshold';

const exactTotalPaths = new Set(['passed.total', 'failed.total', 'skipped.total', 'no_impact.total', 'error.total']);

function parseExactCount(value: string): number {
  return value.trim() === '' ? Number.NaN : Number(value);
}

function parseInlineThresholds(template: string): ThresholdValues {
  const values: Record<string, number> = {};
  for (const entry of template.split(',')) {
    const pair = entry.trim();
    const start = pair.startsWith('{') ? 1 : 0;
    const end = pair.endsWith('}') ? -1 : pair.length;
    const unbraced = pair.slice(start, end);
    const [name, ...parts] = unbraced.split(':');
    const key = name.trim();
    const value = parts.join(':').trim();
    values[key] = exactTotalPaths.has(key) ? parseExactCount(value) : Number.parseInt(value, 10);
  }
  return unflattenThreshold(values);
}

function parseThresholdTemplate(source: string): ThresholdValues {
  const thresholds = YAML.parse(source);
  for (const path of exactTotalPaths) {
    const value = get(thresholds, path);
    if (isString(value)) {
      set(thresholds, path, parseExactCount(value));
    }
  }
  return Object.values(thresholds).every(isNumber) ? unflattenThreshold(thresholds) : thresholds;
}

export default class Threshold extends BaseCommand<typeof Threshold> {
  static readonly usage = '<%= command.id %> -i <hdf-json> [-I <flattened-threshold-json> | -T <template-file>] [-h] [-L info|warn|debug|verbose]';

  static readonly description = 'Validate the compliance and status counts of an HDF file';

  static readonly examples = [
    {
      description: '\u{1B}[93mProviding a threshold template file\u{1B}[0m',
      command: '<%= config.bin %> <%= command.id %> -i rhel7-results.json -T threshold.yaml',
    },
    {
      description: '\u{1B}[93mSpecifying the threshold inline\u{1B}[0m',
      command: '<%= config.bin %> <%= command.id %> -i rhel7-results.json -I "{compliance.min: 80}, {passed.total.min: 18}, {failed.total.max: 2}"',
    },
  ];

  static readonly flags = {
    input: Flags.string({
      char: 'i',
      required: true,
      description: 'The HDF JSON File to be validated by the threshold values',
    }),
    templateInline: Flags.string({
      char: 'I',
      required: false,
      exclusive: ['templateFile'],
      description: 'An inline (on the command line) flattened JSON containing the validation thresholds (Intended for backwards compatibility with InSpec Tools)',
    }),
    templateFile: Flags.string({
      char: 'T',
      required: false,
      exclusive: ['templateInline'],
      description: 'A threshold YAML file containing expected threshold values. Generate it using the "saf generate threshold" command',
    }),
  };

  async run() {
    const { flags } = await this.parse(Threshold);
    let thresholds: ThresholdValues;
    if (flags.templateInline) {
      thresholds = parseInlineThresholds(flags.templateInline);
    } else if (flags.templateFile) {
      thresholds = parseThresholdTemplate(fs.readFileSync(flags.templateFile, 'utf8'));
    } else {
      console.log('Please provide an inline compliance template or a compliance file.');
      console.log('See https://github.com/mitre/saf/wiki/Validation-with-Thresholds for more information');
      return;
    }

    const parsedExecJSON = convertFileContextual(fs.readFileSync(flags.input, 'utf8'));
    const overallStatusCounts = extractStatusCounts(parsedExecJSON.contains[0] as ContextualizedProfile);
    if (thresholds.compliance) {
      const overallCompliance = calculateCompliance(overallStatusCounts);
      try {
        exitNonZeroIfTrue(Boolean(thresholds.compliance.min && overallCompliance < thresholds.compliance.min), 'Overall compliance minimum was not satisfied'); // Compliance Minimum
        exitNonZeroIfTrue(Boolean(thresholds.compliance.max && overallCompliance > thresholds.compliance.max), 'Overall compliance maximum was not satisfied'); // Compliance Maximum
      } catch {
        process.exitCode = 1;
        return;
      }
    }

    // Total Pass/Fail/Skipped/No Impact/Error
    for (const statusThreshold of exactTotalPaths) {
      const total = get(thresholds, statusThreshold);
      if (!isNumber(total)) {
        continue;
      }

      const [statusName] = statusThreshold.split('.');
      const actualCount = get(overallStatusCounts, renameStatusName(statusName));
      try {
        exitNonZeroIfTrue(!Number.isSafeInteger(total) || total < 0, `${statusThreshold}: Expected a non-negative safe integer.`);
        exitNonZeroIfTrue(
          actualCount !== total,
          `${statusThreshold}: Threshold not met. Number of received total ${statusName} controls (${actualCount}) is not equal to your set threshold for the number of ${statusName} controls (${total})`,
        );
      } catch {
        process.exitCode = 1;
        return;
      }
    }

    for (const totalMinimum of totalMin) {
      const [statusName] = totalMinimum.split('.');
      if (get(thresholds, totalMinimum) !== undefined) {
        try {
          const actualCount = get(overallStatusCounts, renameStatusName(statusName));
          exitNonZeroIfTrue(
            Boolean(
              actualCount
              < get(thresholds, totalMinimum),
            ),
            `${totalMinimum}: Threshold not met. Number of received total ${totalMinimum.split('.')[0]} controls (${actualCount}) is less than your set threshold for the number of ${totalMinimum.split('.')[0]} controls (${get(thresholds, totalMinimum)})`,
          );
        } catch {
          process.exitCode = 1;
          return;
        }
      }
    }

    for (const totalMaximum of totalMax) {
      const [statusName] = totalMaximum.split('.');
      if (get(thresholds, totalMaximum) !== undefined) {
        try {
          const actualCount = get(overallStatusCounts, renameStatusName(statusName));
          exitNonZeroIfTrue(
            Boolean(
              actualCount
              > get(thresholds, totalMaximum),
            ),
            `${totalMaximum}: Threshold not met. Number of received total ${totalMaximum.split('.')[0]} controls (${actualCount}) is greater than your set threshold for the number of ${totalMaximum.split('.')[0]} controls (${get(thresholds, totalMaximum)})`,
          );
        } catch {
          process.exitCode = 1;
          return;
        }
      }
    }

    // All Severities Pass/Fail/Skipped/No Impact/Error
    for (const [severity, targetPaths] of Object.entries(severityTargetsObject)) {
      const criticalStatusCounts = extractStatusCounts(parsedExecJSON.contains[0] as ContextualizedProfile, severity);
      for (const statusCountThreshold of targetPaths) {
        const [statusName, , thresholdType] = statusCountThreshold.split('.');
        if (thresholdType === 'min' && get(thresholds, statusCountThreshold) !== undefined) {
          try {
            const actualCount = get(criticalStatusCounts, renameStatusName(statusName));
            exitNonZeroIfTrue(
              Boolean(
                actualCount < get(thresholds, statusCountThreshold),
              ),
              `${statusCountThreshold}: Threshold not met. Number of received total ${statusCountThreshold.split('.')[0]} controls (${actualCount}) is less than your set threshold for the number of ${statusCountThreshold.split('.')[0]} controls (${get(thresholds, statusCountThreshold)})`,
            );
          } catch {
            process.exitCode = 1;
            return;
          }
        } else if (thresholdType === 'max' && get(thresholds, statusCountThreshold) !== undefined) {
          try {
            const actualCount = get(criticalStatusCounts, renameStatusName(statusName));
            exitNonZeroIfTrue(
              Boolean(
                actualCount > get(thresholds, statusCountThreshold),
              ),
              `${statusCountThreshold}: Threshold not met. Number of received total ${statusCountThreshold.split('.')[0]} controls (${actualCount}) is greater than your set threshold for the number of ${statusCountThreshold.split('.')[0]} controls (${get(thresholds, statusCountThreshold)})`,
            );
          } catch {
            process.exitCode = 1;
            return;
          }
        }
      }
    }

    // Expect Control IDs to match placed severities
    const controlIdMap = getControlIdMap(parsedExecJSON.contains[0] as ContextualizedProfile);
    for (const targetPaths of Object.values(statusSeverityPaths)) {
      for (const targetPath of targetPaths) {
        const expectedControlIds: string[] | undefined = get(thresholds, targetPath);
        if (!expectedControlIds) {
          continue;
        }

        const actualControlIds: string[] = get(controlIdMap, targetPath, []);
        const actualControlsDescription = actualControlIds.length > 0 ? `only contained [${actualControlIds.join(', ')}]` : 'contained no controls';
        for (const expectedControlId of expectedControlIds) {
          try {
            exitNonZeroIfTrue(
              !actualControlIds.includes(expectedControlId),
              `Expected ${targetPath} to contain control ${expectedControlId} but it ${actualControlsDescription}`,
            );
          } catch {
            process.exitCode = 1;
            return;
          }
        }

        try {
          exitNonZeroIfTrue(
            expectedControlIds.length !== actualControlIds.length,
            `Expected ${targetPath} to contain ${expectedControlIds.length} controls but it contained ${actualControlIds.length}`,
          );
        } catch {
          process.exitCode = 1;
          return;
        }
      }
    }

    console.log('All validation tests passed');
  }
}
