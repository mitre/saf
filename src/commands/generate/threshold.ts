import fs from 'fs';
import { Flags } from '@oclif/core';
import { convertFileContextual, type ContextualizedProfile } from 'inspecjs';
import get from 'lodash/get';
import set from 'lodash/set';
import YAML from 'yaml';
import type { ThresholdValues } from '../../types/threshold';
import { calculateCompliance, extractStatusCounts, getControlIdMap, renameStatusName, severityTargetsObject } from '../../utils/threshold';
import { BaseCommand } from '../../utils/oclif/base_command';

export default class GenerateThreshold extends BaseCommand<typeof GenerateThreshold> {
  static readonly usage = '<%= command.id %> -i <hdf-json> [-o <threshold-yaml>] [-h] [-e] [-c]';

  static readonly description = 'Generate a compliance template for "saf validate threshold".\n'
    + 'Default output states that you must have your current control counts or better\n'
    + '(More Passes and/or less Fails/Skips/Not Applicable/No Impact/Errors)';

  static readonly examples = ['<%= config.bin %> <%= command.id %> -i rhel7-results.json -e -c -o output.yaml'];

  static readonly flags = {
    input: Flags.string({ char: 'i', required: true, description: 'Input HDF JSON File' }),
    output: Flags.string({ char: 'o', required: false, description: 'Output Threshold YAML File' }),
    exact: Flags.boolean({ char: 'e', description: 'All counts should be exactly the same when validating, not just less than or greater than' }),
    generateControlIds: Flags.boolean({ char: 'c', required: false, description: 'Validate control IDs have the correct severity and status' }),
  };

  async run() {
    const { flags } = await this.parse(GenerateThreshold);
    const parsedExecJSON = convertFileContextual(fs.readFileSync(flags.input, 'utf8'));
    const parsedProfile = parsedExecJSON.contains[0] as ContextualizedProfile;
    const overallStatusCounts = extractStatusCounts(parsedProfile);
    const overallCompliance = calculateCompliance(overallStatusCounts);

    // Overall compliance counts
    const thresholds: Required<ThresholdValues> = {
      compliance: flags.exact
        ? { min: overallCompliance, max: overallCompliance }
        : { min: overallCompliance },
      passed: {},
      failed: {},
      skipped: {},
      error: {},
      no_impact: {},
    };

    // Severity counts
    for (const [severity, severityTargets] of Object.entries(severityTargetsObject)) {
      const severityStatusCounts = extractStatusCounts(parsedProfile, severity);
      for (const severityTarget of severityTargets) {
        const [statusName, , thresholdType] = severityTarget.split('.');
        const defaultThresholdType = statusName === 'passed' ? 'min' : 'max';
        if (thresholdType === defaultThresholdType || flags.exact) {
          set(thresholds, severityTarget, get(severityStatusCounts, renameStatusName(statusName)));
        }
      }
    }

    // Total counts
    thresholds.passed.total = { min: overallStatusCounts.Passed };
    thresholds.failed.total = { max: overallStatusCounts.Failed };
    thresholds.skipped.total = { max: overallStatusCounts['Not Reviewed'] };
    thresholds.error.total = { max: overallStatusCounts['Profile Error'] };
    thresholds.no_impact.total = { max: overallStatusCounts['Not Applicable'] };

    // Expected control ID status and severity
    if (flags.generateControlIds) {
      getControlIdMap(parsedProfile, thresholds);
    }

    if (flags.output) {
      fs.writeFileSync(flags.output, YAML.stringify(thresholds));
    } else {
      console.log(YAML.stringify(thresholds));
    }
  }
}
