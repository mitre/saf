import fs from 'fs';
import get from 'lodash/get';
import path from 'path';
import {
  AnchoreGrypeMapper,
  ASFFResults,
  BurpSuiteResults,
  CheckovMapper,
  ChecklistResults,
  ConveyorResults,
  CycloneDXSBOMResults,
  DBProtectMapper,
  DependencyTrackMapper,
  fingerprint,
  INPUT_TYPES,
  FortifyResults,
  JfrogXrayMapper,
  MsftSecureScoreResults,
  NessusResults,
  NetsparkerResults,
  NeuVectorMapper,
  NiktoMapper,
  PrismaMapper,
  SarifMapper,
  ScoutsuiteMapper,
  SnykResults,
  TrufflehogResults,
  TwistlockResults,
  XCCDFResultsResults,
  ZapResults,
} from '@mitre/hdf-converters';
import { Flags } from '@oclif/core';
import { basename, checkSuffix, resolveSafeChild, safeFilename } from '../../utils/global';
import { BaseCommand } from '../../utils/oclif/base_command';
import ASFF2HDF from './asff2hdf';
import Zap2HDF from './zap2hdf';

function getInputFilename(): string {
  const inputFileIndex = process.argv.findIndex(
    param => param.toLowerCase() === '-i' || param.toLowerCase() === '--input',
  );
  return inputFileIndex === -1 ? process.env.INPUT_FILE ?? '' : process.argv[inputFileIndex + 1];
}

// export default class Convert extends Command {
export default class Convert extends BaseCommand<typeof Convert> {
  static readonly description
    = 'The generic convert command translates any supported file-based security results set into the Heimdall Data Format';

  static readonly examples = ['<%= config.bin %> <%= command.id %> -i input -o output'];

  private static detectedType: INPUT_TYPES;

  static readonly flags = {
    input: Flags.string({
      char: 'i',
      required: true,
      description: 'Input results set file',
    }),
    output: Flags.string({
      char: 'o',
      required: true,
      description: 'Output results sets',
    }),
    ...Convert.getFlagsForInputFile(getInputFilename()),
  };

  static getFlagsForInputFile(filePath: string) {
    if (filePath) {
      const detectedType: INPUT_TYPES = fingerprint({
        data: fs.readFileSync(filePath, 'utf8'),
        filename: basename(filePath),
      });
      Convert.detectedType = detectedType;
      switch (detectedType) {
        case INPUT_TYPES.ASFF: {
          return ASFF2HDF.flags;
        }

        case INPUT_TYPES.ZAP: {
          return Zap2HDF.flags;
        }

        // catch all other cases:
        // 'grype', 'burp', 'checkov', 'conveyor' 'checklist', 'dbProtect', 'dependencyTrack', 'fortify',
        // 'jfrog', 'msft_secure_score', 'nessus', 'netsparker', 'neuvector' 'nikto',
        // 'prisma', 'sarif', 'cyclonedx_sbom', 'scoutsuite', 'snyk', 'trufflehog',
        // 'twistlock', 'xccdf'
        default: {
          return {};
        }
      }
    }

    return {};
  }

  async run() {
    const { flags } = await this.parse(Convert);
    let converter;
    switch (Convert.detectedType) {
      case INPUT_TYPES.GRYPE: {
        converter = new AnchoreGrypeMapper(
          fs.readFileSync(flags.input, 'utf8'),
        );
        fs.writeFileSync(
          checkSuffix(flags.output),
          JSON.stringify(converter.toHdf(), null, 2),
        );
        break;
      }

      case INPUT_TYPES.ASFF: {
        const securityhub = get(flags, 'securityhub') as unknown as string[];
        const files = securityhub?.map(file => fs.readFileSync(file, 'utf8'));

        converter = new ASFFResults(
          fs.readFileSync(flags.input, 'utf8'),
          files,
        );

        const results = converter.toHdf();

        fs.mkdirSync(flags.output);
        for (const [filename, result] of Object.entries(results)) {
          fs.writeFileSync(
            resolveSafeChild(flags.output, safeFilename(checkSuffix(filename))),
            JSON.stringify(result, null, 2),
          );
        }
        break;
      }

      case INPUT_TYPES.BURP: {
        converter = new BurpSuiteResults(fs.readFileSync(flags.input, 'utf8'));
        fs.writeFileSync(
          checkSuffix(flags.output),
          JSON.stringify(await converter.toHdf(), null, 2),
        );
        break;
      }

      case INPUT_TYPES.CHECKOV: {
        converter = new CheckovMapper(fs.readFileSync(flags.input, 'utf8'));
        fs.writeFileSync(
          checkSuffix(flags.output),
          JSON.stringify(converter.toHdf(), null, 2),
        );
        break;
      }

      case INPUT_TYPES.CONVEYOR: {
        converter = new ConveyorResults(fs.readFileSync(flags.input, 'utf8'));
        const results = converter.toHdf();
        fs.mkdirSync(flags.output);
        for (const [filename, result] of Object.entries(results)) {
          fs.writeFileSync(
            resolveSafeChild(flags.output, safeFilename(checkSuffix(filename))),
            JSON.stringify(result, null, 2),
          );
        }

        break;
      }

      case INPUT_TYPES.CHECKLIST: {
        converter = new ChecklistResults(fs.readFileSync(flags.input, 'utf8'));
        fs.writeFileSync(
          checkSuffix(flags.output),
          JSON.stringify(converter.toHdf(), null, 2),
        );
        break;
      }

      case INPUT_TYPES.DB_PROTECT: {
        converter = new DBProtectMapper(fs.readFileSync(flags.input, 'utf8'));
        fs.writeFileSync(
          checkSuffix(flags.output),
          JSON.stringify(converter.toHdf(), null, 2),
        );
        break;
      }

      case INPUT_TYPES.DEPENDENCY_TRACK: {
        converter = new DependencyTrackMapper(fs.readFileSync(flags.input, 'utf8'));
        fs.writeFileSync(
          checkSuffix(flags.output),
          JSON.stringify(converter.toHdf(), null, 2),
        );
        break;
      }

      case INPUT_TYPES.CYCLONEDX_SBOM: {
        converter = new CycloneDXSBOMResults(
          fs.readFileSync(flags.input, 'utf8'),
        );
        fs.writeFileSync(
          checkSuffix(flags.output),
          JSON.stringify(converter.toHdf(), null, 2),
        );
        break;
      }

      case INPUT_TYPES.FORTIFY: {
        converter = new FortifyResults(fs.readFileSync(flags.input, 'utf8'));
        fs.writeFileSync(
          checkSuffix(flags.output),
          JSON.stringify(await converter.toHdf(), null, 2),
        );
        break;
      }

      case INPUT_TYPES.JFROG: {
        converter = new JfrogXrayMapper(fs.readFileSync(flags.input, 'utf8'));
        fs.writeFileSync(
          checkSuffix(flags.output),
          JSON.stringify(converter.toHdf(), null, 2),
        );
        break;
      }

      case INPUT_TYPES.MSFT_SEC_SCORE: {
        converter = new MsftSecureScoreResults(
          fs.readFileSync(flags.input, 'utf8'),
        );
        for (const result of converter.toHdf()) {
          const outputBase = path.dirname(flags.output);
          const outputPrefix = safeFilename(flags.output.replaceAll(/\.json/gi, ''));
          const auxiliaryData = get(result, 'passthrough.auxiliary_data') as unknown as { name?: string; data?: { reportId?: string } }[];
          const reportId = auxiliaryData.find(data => data.name === 'Microsoft Secure Score')?.data?.reportId;
          fs.writeFileSync(
            resolveSafeChild(outputBase, safeFilename(`${outputPrefix}-${basename(reportId ?? '')}.json`)),
            JSON.stringify(result, null, 2),
          );
        }
        break;
      }

      case INPUT_TYPES.NESSUS: {
        converter = new NessusResults(fs.readFileSync(flags.input, 'utf8'));
        const result = await converter.toHdf();
        const pluralResults = Array.isArray(result) ? result : [];
        const isSingularResult = pluralResults.length === 0;
        const outputBase = path.dirname(flags.output);
        const outputPrefix = safeFilename(flags.output.replaceAll(/\.json/gi, ''));
        for (const element of pluralResults) {
          fs.writeFileSync(
            resolveSafeChild(outputBase, safeFilename(`${outputPrefix}-${basename(element.platform?.target_id || '')}.json`)),
            JSON.stringify(element, null, 2),
          );
        }

        if (isSingularResult) {
          fs.writeFileSync(
            checkSuffix(flags.output),
            JSON.stringify(result, null, 2),
          );
        }

        break;
      }

      case INPUT_TYPES.NEUVECTOR: {
        converter = new NeuVectorMapper(fs.readFileSync(flags.input, 'utf8'));
        fs.writeFileSync(
          checkSuffix(flags.output),
          JSON.stringify(converter.toHdf(), null, 2),
        );
        break;
      }

      case INPUT_TYPES.NETSPARKER: {
        converter = new NetsparkerResults(fs.readFileSync(flags.input, 'utf8'));
        fs.writeFileSync(
          checkSuffix(flags.output),
          JSON.stringify(await converter.toHdf(), null, 2),
        );
        break;
      }

      case INPUT_TYPES.NIKTO: {
        converter = new NiktoMapper(fs.readFileSync(flags.input, 'utf8'));
        fs.writeFileSync(
          checkSuffix(flags.output),
          JSON.stringify(converter.toHdf(), null, 2),
        );
        break;
      }

      case INPUT_TYPES.PRISMA: {
        converter = new PrismaMapper(
          fs.readFileSync(flags.input, { encoding: 'utf8' }),
        );
        const results = converter.toHdf();

        fs.mkdirSync(flags.output);
        for (const result of results) {
          fs.writeFileSync(
            resolveSafeChild(
              flags.output,
              safeFilename(`${result.platform?.target_id}.json`),
            ),
            JSON.stringify(result, null, 2),
          );
        }
        break;
      }

      case INPUT_TYPES.SARIF: {
        converter = new SarifMapper(fs.readFileSync(flags.input, 'utf8'));
        fs.writeFileSync(
          checkSuffix(flags.output),
          JSON.stringify(converter.toHdf(), null, 2),
        );
        break;
      }

      case INPUT_TYPES.SCOUTSUITE: {
        converter = new ScoutsuiteMapper(fs.readFileSync(flags.input, 'utf8'));
        fs.writeFileSync(
          checkSuffix(flags.output),
          JSON.stringify(converter.toHdf(), null, 2),
        );
        break;
      }

      case INPUT_TYPES.SNYK: {
        converter = new SnykResults(fs.readFileSync(flags.input, 'utf8'));
        const result = converter.toHdf();
        const pluralResults = Array.isArray(result) ? result : [];
        const isSingularResult = pluralResults.length === 0;
        const outputBase = path.dirname(flags.output);
        const outputPrefix = safeFilename(flags.output.replaceAll(/\.json/gi, ''));
        for (const element of pluralResults) {
          fs.writeFileSync(
            resolveSafeChild(outputBase, safeFilename(`${outputPrefix}-${basename(element.platform?.target_id || '')}.json`)),
            JSON.stringify(element, null, 2),
          );
        }

        if (isSingularResult) {
          fs.writeFileSync(
            checkSuffix(flags.output),
            JSON.stringify(result, null, 2),
          );
        }

        break;
      }

      case INPUT_TYPES.TRUFFLEHOG: {
        converter = new TrufflehogResults(fs.readFileSync(flags.input, 'utf8'));
        fs.writeFileSync(
          checkSuffix(flags.output),
          JSON.stringify(converter.toHdf(), null, 2),
        );
        break;
      }

      case INPUT_TYPES.TWISTLOCK: {
        converter = new TwistlockResults(fs.readFileSync(flags.input, 'utf8'));
        fs.writeFileSync(
          checkSuffix(flags.output),
          JSON.stringify(converter.toHdf(), null, 2),
        );
        break;
      }

      case INPUT_TYPES.XCCDF: {
        converter = new XCCDFResultsResults(
          fs.readFileSync(flags.input, 'utf8'),
        );
        fs.writeFileSync(
          checkSuffix(flags.output),
          JSON.stringify(await converter.toHdf(), null, 2),
        );
        break;
      }

      case INPUT_TYPES.ZAP: {
        converter = new ZapResults(
          fs.readFileSync(flags.input, 'utf8'),
          get(flags, 'name'),
        );
        fs.writeFileSync(
          checkSuffix(flags.output),
          JSON.stringify(await converter.toHdf(), null, 2),
        );
        break;
      }

      default: {
        throw new Error(`Unknown filetype provided: ${getInputFilename()}
        The generic convert command should only be used for taking supported file-based security results and converting into Heimdall Data Format
        For more information, run "saf convert --help"`);
      }
    }
  }
}
