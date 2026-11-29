import fs from 'fs';
import { Flags } from '@oclif/core';
import get from 'lodash/get';
import isPlainObject from 'lodash/isPlainObject';
import type { ExecJSON } from 'inspecjs';
import { addAttestationToHDF, parseXLSXAttestations, type Attestation } from '@mitre/hdf-converters';
import yaml from 'yaml';
import { basename, resolveSafeChild, safeFilename } from '../../utils/global';
import { BaseCommand } from '../../utils/oclif/base_command';

export default class ApplyAttestation extends BaseCommand<typeof ApplyAttestation> {
  static readonly usage = '<%= command.id %> -i <input-hdf-json>... <attestation>... -o <output-hdf-path>';

  static readonly description = 'Apply one or more attestation files to one or more HDF results sets';

  static readonly examples = [
    '<%= config.bin %> <%= command.id %> -i hdf.json attestation.json -o new-hdf.json',
    '<%= config.bin %> <%= command.id %> -i hdf1.json hdf2.json attestation.xlsx -o outputDir',
  ];

  static readonly flags = {
    input: Flags.string({ char: 'i', required: true, multiple: true, description: 'Your input HDF and Attestation file(s)' }),
    output: Flags.string({ char: 'o', required: true, description: 'Output file or folder (for multiple executions)' }),
  };

  async run() {
    const { flags } = await this.parse(ApplyAttestation);

    const executions: Record<string, ExecJSON.Execution> = {};

    const attestationGroups = await Promise.all(flags.input.map(async (inputFile): Promise<Attestation[]> => {
      const inputContents = fs.readFileSync(inputFile);
      let inputData;
      try {
        inputData = JSON.parse(inputContents.toString('utf8'));
      } catch {
        if (inputFile.toLowerCase().endsWith('xlsx')) {
          // We have a spreadsheet
          return await parseXLSXAttestations(inputContents);
        }
        if (inputFile.toLowerCase().endsWith('yml') || inputFile.toLowerCase().endsWith('yaml')) {
          // We have a YAML
          return [...yaml.parse(inputContents.toString('utf8'))];
        }
        throw new Error(`Unknown input file: ${inputFile}`);
      }

      if (Array.isArray(inputData) && inputData.length > 0 && get(inputData, '[0].control_id')) {
        // We have an attestations JSON
        return inputData;
      }
      if (Array.isArray(get(inputData, 'plugins.inspec-reporter-json-hdf.attestations'))) {
        // We have a legacy Inspec Tools attestations file
        return get(inputData, 'plugins.inspec-reporter-json-hdf.attestations');
      }
      if (isPlainObject(inputData) && 'profiles' in inputData) {
        // We have an execution file
        executions[basename(inputFile)] = inputData;
        return [];
      }
      console.error(`Unknown input file: ${inputFile}`);
      process.exit(1);
    }));
    // Apply overlapping attestations in the order the input files were supplied.
    const attestations = attestationGroups.flat();

    if (Object.entries(executions).length > 1 && !fs.existsSync(flags.output)) {
      fs.mkdirSync(flags.output);
    }

    if (Object.keys(executions).length === 0) {
      throw new Error('Please provide at least one HDF file');
    }

    for (const [originalFilename, execution] of Object.entries(executions)) {
      const applied = addAttestationToHDF(execution, attestations);
      const outputPath = Object.entries(executions).length <= 1
        ? flags.output
        : resolveSafeChild(flags.output, safeFilename(originalFilename));
      fs.writeFileSync(outputPath, JSON.stringify(applied, null, 2));
    }
  }
}
