import type { ExecJSON } from 'inspecjs';
import omit from 'lodash/omit';

export function omitHDFChangingFields(
  input: Partial<ExecJSON.Execution> & { profiles: ExecJSON.Profile[] },
) {
  return {
    ...omit(input, ['version', 'platform.release', 'profiles[0].sha256', 'profiles[0].version']),
    profiles: input.profiles.map((profile) => {
      return {
        ...profile,
        controls: profile.controls.map((control) => {
          return {
            ...control,
            attestation_data: {
              ...omit(control.attestation_data, 'updated'),
            },
            results: control.results.map((result) => {
              return {
                ...omit(result, 'start_time'),
                message: result.message?.replaceAll(/Updated:.*\n/g, ''),
              };
            }),
          };
        }),
      };
    }),
  };
}

export function omitChecklistChangingFields(input: string) {
  // remove UUIDs and the heimdall version
  return input.replaceAll(/[0-9a-fA-F]{8}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{12}/gm, '')
    .replace(/<!--Heimdall Version :: \S+-->/, '');
}

export function omitHtmlChangingFields(input: string) {
  return input.replace(/(tailwindcss .+ \|)/, 'TAILWIND VERSION')
    .replace(/TW Elements \d+\.\d+\.\d+/, 'TW ELEMENTS VERSION');
}

export function normalizeNewLines(input: string): string {
  return input.replaceAll('\r\n', '\n');
}
