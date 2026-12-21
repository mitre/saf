import { runCommand } from '@oclif/test';
import fs from 'fs';
import path from 'path';
import tmp from 'tmp';
import { expect, it } from 'vitest';

it('matches the expected condensed HDF output', async () => {
  const tmpobj = tmp.dirSync({ unsafeCleanup: true });
  try {
    const output = path.join(tmpobj.name, 'condensed.json');
    await runCommand([
      'convert hdf2condensed',
      '-i',
      path.resolve('./test/sample_data/asff/asff-aws_foundational_security_best_practices_v1.0.0-hdf.json'),
      '-o',
      output,
    ]);

    const condensed = JSON.parse(fs.readFileSync(output, 'utf8'));
    const expectedFile = path.resolve('./test/sample_data/HDF/output/condensed/asff-aws_foundational_security_best_practices_v1.0.0-condensed.json');
    const expected = JSON.parse(fs.readFileSync(expectedFile, 'utf8'));
    expect(condensed).to.eql(expected);
  } finally {
    tmpobj.removeCallback();
  }
});
