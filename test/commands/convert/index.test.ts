import { runCommand } from '@oclif/test';
import fs from 'fs';
import path from 'path';
import tmp from 'tmp';
import { describe, expect, it, vi } from 'vitest';
import { omitHDFChangingFields } from '../utils';

describe('Test generic convert command', () => {
  it('Burp Suite example', async () => {
    const tmpobj = tmp.dirSync({ unsafeCleanup: true });
    const input = path.resolve('./test/sample_data/burpsuite/sample_input_report/zero.webappsecurity.com.min');
    vi.stubEnv('INPUT_FILE', input);
    await runCommand<{ name: string }>([
      'convert',
      '-i',
      input,
      '-o',
      `${tmpobj.name}/burpsuite-generic.json`,
    ]);

    const test = JSON.parse(fs.readFileSync(`${tmpobj.name}/burpsuite-generic.json`, 'utf8'));
    const sample = JSON.parse(fs.readFileSync(path.resolve('./test/sample_data/burpsuite/burpsuite-hdf.json'), 'utf8'));
    expect(omitHDFChangingFields(test)).to.eql(omitHDFChangingFields(sample));
  });

  // Regression for #9702: fingerprint() returns INPUT_TYPES.GRYPE ('grype'),
  // but the generic dispatch switched on the unreachable string 'anchoregrype',
  // so Grype files fell through to "Unknown filetype provided".
  it('Anchore Grype example', async () => {
    const tmpobj = tmp.dirSync({ unsafeCleanup: true });
    const input = path.resolve('./test/sample_data/anchoregrype/sample_input_report/anchore_grype.json');
    vi.stubEnv('INPUT_FILE', input);
    await runCommand<{ name: string }>([
      'convert',
      '-i',
      input,
      '-o',
      `${tmpobj.name}/anchoregrype-generic.json`,
    ]);

    const test = JSON.parse(fs.readFileSync(`${tmpobj.name}/anchoregrype-generic.json`, 'utf8'));
    const sample = JSON.parse(fs.readFileSync(path.resolve('./test/sample_data/anchoregrype/anchore-grype-hdf.json'), 'utf8'));
    expect(omitHDFChangingFields(test)).to.eql(omitHDFChangingFields(sample));
  });
});
