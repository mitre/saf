import { runCommand } from '@oclif/test';
import fs from 'fs';
import path from 'path';
import tmp from 'tmp';
import { describe, expect, it } from 'vitest';

// Functional tests
describe('Test generate delta command', { concurrent: false }, () => {
  const tmpobj = tmp.dirSync({ unsafeCleanup: true });

  // should process delta request with rule id type
  it('should generate the controls for delta request with "rule" id type', async () => {
    await runCommand<{ name: string }>([
      'generate delta',
      '-J',
      path.resolve('./test/sample_data/inspec/json/rhel-7-v3r7-mini-sample-profile.json'),
      '-X',
      path.resolve('./test/sample_data/xccdf/stigs/rhel-7-v3r8-mini-sample-xxcdf.xml'),
      '-o',
      tmpobj.name,
      '-T',
      'rule',
    ]);
    const fileCount = fs.readdirSync(`${tmpobj.name}/controls/`).length;
    expect(fileCount).to.eql(4);
  });

  // should process delta request with group id type
  it('should generate the controls for delta request with "group" id type', async () => {
    await runCommand<{ name: string }>([
      'generate delta',
      '-J',
      path.resolve('./test/sample_data/inspec/json/rhel-7-v3r7-mini-sample-profile.json'),
      '-X',
      path.resolve('./test/sample_data/xccdf/stigs/rhel-7-v3r8-mini-sample-xxcdf.xml'),
      '-o',
      tmpobj.name,
      '-T',
      'group',
    ]);
    const fileCount = fs.readdirSync(`${tmpobj.name}/controls/`).length;
    expect(fileCount).to.eql(4);
  });

  // should process delta request with cis id type
  it('should generate the controls for delta request with "cis" id type', async () => {
    await runCommand<{ name: string }>([
      'generate delta',
      '-J',
      path.resolve('./test/sample_data/inspec/json/rhel-7-v3r7-mini-sample-profile.json'),
      '-X',
      path.resolve('./test/sample_data/xccdf/stigs/rhel-7-v3r8-mini-sample-xxcdf.xml'),
      '-o',
      tmpobj.name,
      '-T',
      'cis',
    ]);
    const fileCount = fs.readdirSync(`${tmpobj.name}/controls/`).length;
    expect(fileCount).to.eql(4);
  });

  // should process delta request with version id type
  it('should generate the controls for delta request with "version" id type', async () => {
    await runCommand<{ name: string }>([
      'generate delta',
      '-J',
      path.resolve('./test/sample_data/inspec/json/rhel-7-v3r7-mini-sample-profile.json'),
      '-X',
      path.resolve('./test/sample_data/xccdf/stigs/rhel-7-v3r8-mini-sample-xxcdf.xml'),
      '-o',
      `${tmpobj.name}/controls`,
      '-T',
      'version',
    ]);
    const fileCount = fs.readdirSync(`${tmpobj.name}/controls/`).length;
    expect(fileCount).to.eql(4);
  });

  // should process delta request with the default id type, generate the
  // output folder, and place new controls in the generated out folder
  it('should generate the output folder, place new controls on the output folder for review', async () => {
    await runCommand<{ name: string }>([
      'generate delta',
      '-J',
      path.resolve('./test/sample_data/inspec/json/rhel-7-v3r7-mini-sample-profile.json'),
      '-X',
      path.resolve('./test/sample_data/xccdf/stigs/rhel-7-v3r8-mini-sample-xxcdf.xml'),
      '-o',
      `${tmpobj.name}/RHEL_7`,
    ]);
    const fileCount = fs.readdirSync(`${tmpobj.name}/RHEL_7/controls/`).length;
    expect(fileCount).to.eql(4);
  });

  // should generate a report for the delta process, place the report on specified directory
  it('should generate a report with given file name and place it on the specified directory', async () => {
    await runCommand<{ name: string }>([
      'generate delta',
      '-J',
      path.resolve('./test/sample_data/inspec/json/rhel-7-v3r7-mini-sample-profile.json'),
      '-X',
      path.resolve('./test/sample_data/xccdf/stigs/rhel-7-v3r8-mini-sample-xxcdf.xml'),
      '-o',
      `${tmpobj.name}/RHEL_7`,
      '-r',
      `${tmpobj.name}/RHEL_7/my-report.md`,
    ]);
    expect(fs.lstatSync(`${tmpobj.name}/RHEL_7/my-report.md`).isFile()).toBe(true);
  });

  // should generate a report for the delta process, place the report on default directory
  it('should generate a report name delta.md and place it in the default directory', async () => {
    await runCommand<{ name: string }>([
      'generate delta',
      '-J',
      path.resolve('./test/sample_data/inspec/json/rhel-7-v3r7-mini-sample-profile.json'),
      '-X',
      path.resolve('./test/sample_data/xccdf/stigs/rhel-7-v3r8-mini-sample-xxcdf.xml'),
      '-o',
      tmpobj.name,
      '-r',
      tmpobj.name,
    ]);
    expect(fs.lstatSync(`${tmpobj.name}/delta.md`).isFile()).toBe(true);
  });

  it('should require --inspecPath when using fuzzy logic to match and map controls', async () => {
    const { stderr } = await runCommand<{ name: string }>([
      'generate delta',
      '-J',
      path.resolve('./test/sample_data/inspec/json/profile_and_controls/Windows_Server_2019_v1r3_mini-profile.json'),
      '-X',
      path.resolve('./test/sample_data/xccdf/stigs/Windows_Server_2022_V2R1_mini-sample-xccdf.xml'),
      '-o',
      tmpobj.name,
      '-M',
      '-c',
      path.resolve('./test/sample_data/inspec/json/profile_and_controls/windows_server_2019_v1r3_mini_controls/'),
    ]);
    expect(stderr).to.include('-M');
    expect(stderr).to.include('inspecPath');
  });

  // should process delta using the fuzzy logic
  it('should generate the correct number of controls using fuzzy logic to match and map controls', async ({ onTestFinished }) => {
    const tempWorkspace = tmp.dirSync({
      unsafeCleanup: true,
      ...(process.platform === 'win32' && { tmpdir: process.cwd() }),
    });
    onTestFinished(tempWorkspace.removeCallback);
    const fixtureDir = path.resolve('./test/sample_data/inspec/json/profile_and_controls');
    const profileDir = path.join(tempWorkspace.name, 'mapping-input');
    const controlsDir = path.join(profileDir, 'controls');
    const outputDir = path.join(tempWorkspace.name, 'mapping-output');
    fs.cpSync(path.join(fixtureDir, 'windows_server_2019_v1r3_mini_controls'), controlsDir, { recursive: true });
    fs.copyFileSync(path.join(fixtureDir, 'inspec.yml'), path.join(profileDir, 'inspec.yml'));

    const { error, stdout } = await runCommand<{ name: string }>([
      'generate delta',
      '-J',
      path.join(fixtureDir, 'Windows_Server_2019_v1r3_mini-profile.json'),
      '-I',
      'cinc-auditor',
      '-X',
      path.resolve('./test/sample_data/xccdf/stigs/Windows_Server_2022_V2R1_mini-sample-xccdf.xml'),
      '-o',
      `"${outputDir}"`,
      '-M',
      '-c',
      `"${controlsDir}"`,
    ]);
    expect(error, stdout).toBeUndefined();
    expect(stdout).to.include('Total Controls Available for Delta:  5');
    expect(stdout).to.include('Total Controls Found on XCCDF:  5');
    expect(stdout).to.include('Match Controls:  5');
    expect(stdout).to.include('Best Match Candidate:  V-93461 --> SV-254242');
    expect(stdout).to.include('Best Match Candidate:  V-93473 --> SV-254239');
    expect(stdout).to.include('Best Match Candidate:  V-93205 --> SV-254240');
    expect(stdout).to.include('Best Match Candidate:  V-93207 --> SV-254241');
    expect(stdout).to.include('Best Match Candidate:  V-93461 --> SV-254242');

    const delta = JSON.parse(fs.readFileSync(path.join(outputDir, 'delta.json'), 'utf8'));
    const expectedLinks = JSON.parse(fs.readFileSync(path.join(fixtureDir, 'Windows_Server_2019_to_2022_mini-expected-links.json'), 'utf8'));
    expect(delta.links).toMatchObject(expectedLinks);
  });

  it('preserves the source Ruby check in every target of a one-to-many mapping', async ({ onTestFinished }) => {
    const temporaryWorkspace = tmp.dirSync({
      unsafeCleanup: true,
      ...(process.platform === 'win32' && { tmpdir: process.cwd() }),
    });
    onTestFinished(temporaryWorkspace.removeCallback);
    const profileDirectory = path.join(temporaryWorkspace.name, 'source-profile');
    const controlsDirectory = path.join(profileDirectory, 'controls');
    const outputDirectory = path.join(temporaryWorkspace.name, 'output');
    const sourceFile = path.join(controlsDirectory, 'SV-257780.rb');
    const sourceRuby = `control 'SV-257780' do
  title 'Source control'
  impact 0.5
  tag gtitle: 'SRG-OS-000257-GPOS-00098'
  tag cci: ['CCI-001494']
  describe 42 do
    it { should eq 42 }
  end
end
`;
    fs.mkdirSync(controlsDirectory, { recursive: true });
    fs.writeFileSync(path.join(profileDirectory, 'inspec.yml'), 'name: split-source\nversion: 1.0.0\n');
    fs.writeFileSync(sourceFile, sourceRuby);

    const { error, stderr } = await runCommand([
      'generate delta',
      '-I',
      'cinc-auditor',
      '-c',
      `"${controlsDirectory}"`,
      '-X',
      path.resolve('./test/sample_data/delta-matching/one-to-many-target-xccdf.xml'),
      '-o',
      `"${outputDirectory}"`,
      '-M',
    ]);
    expect(error, stderr).toBeUndefined();

    const delta = JSON.parse(fs.readFileSync(path.join(outputDirectory, 'delta.json'), 'utf8'));
    expect(delta.links).toMatchObject([
      { oldId: 'SV-257780', newId: 'SV-273801', relationship: 'primary' },
      { oldId: 'SV-257780', newId: 'SV-273802', relationship: 'related' },
      { oldId: 'SV-257780', newId: 'SV-273803', relationship: 'related' },
    ]);

    const targetIds = ['SV-273801', 'SV-273802', 'SV-273803'];
    const stagedDirectory = path.join(profileDirectory, 'mapped_controls', 'controls');
    expect(fs.readdirSync(stagedDirectory)).toHaveLength(targetIds.length);
    for (const targetId of targetIds) {
      const stagedRuby = fs.readFileSync(path.join(stagedDirectory, `${targetId}.rb`), 'utf8');
      expect(stagedRuby).toBe(sourceRuby.replace('SV-257780', () => targetId));

      const generatedRuby = fs.readFileSync(path.join(outputDirectory, 'controls', `${targetId}.rb`), 'utf8');
      expect(generatedRuby).toMatch(new RegExp(`^control ['"]${targetId}['"] do`, 'm'));
      expect(generatedRuby).toContain('describe 42 do');
      expect(generatedRuby).toContain('it { should eq 42 }');
    }
    expect(fs.readFileSync(sourceFile, 'utf8')).toBe(sourceRuby);
  });
});
