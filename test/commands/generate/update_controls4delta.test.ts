import { runCommand } from '@oclif/test';
import fs from 'fs';
import path from 'path';
import tmp from 'tmp';
import { describe, expect, it } from 'vitest';

const itOnWindows = process.platform === 'win32' ? it : it.skip;

function createTempWorkspace() {
  return tmp.dirSync({
    unsafeCleanup: true,
    ...(process.platform === 'win32' && { tmpdir: process.cwd() }),
  });
}

// Functional tests
describe('Test generate update_controls4delta command', { concurrent: false }, () => {
  // This command updates controls in place, so tests must operate on a temp copy
  // of the fixture controls rather than the checked-in sample files
  it('should rename and back up legacy controls using --inspecJsonFile', async () => {
    const tempWorkspace = createTempWorkspace();
    const sourceControlsDir = path.resolve('./test/sample_data/inspec/json/profile_and_controls/windows_server_2019_v1r3_mini_controls');
    const tempControlsDir = path.join(tempWorkspace.name, 'controls');

    // Copy the sample controls into a temporary directory so the command can
    // safely rename files without affecting the repository fixtures
    fs.cpSync(sourceControlsDir, tempControlsDir, { recursive: true });

    await runCommand<{ name: string }>([
      'generate update_controls4delta',
      '-J',
      path.resolve('./test/sample_data/inspec/json/profile_and_controls/Windows_Server_2019_v1r3_mini-profile.json'),
      '-X',
      path.resolve('./test/sample_data/xccdf/stigs/Windows_Server_2019_V3R2_xccdf.xml'),
      '-c',
      tempControlsDir,
    ]);

    // The temp controls directory should only contain the 5 updated controls
    // that were processed and not any of the others included in the XCCDF STIG
    const fileCount = fs.readdirSync(tempControlsDir).length;
    expect(fileCount).to.eql(5);

    // These files represent the updated XCCDF control IDs that should exist after the command is run
    expect(fs.existsSync(path.join(tempControlsDir, 'SV-205844.rb'))).to.eql(true);
    expect(fs.existsSync(path.join(tempControlsDir, 'SV-205845.rb'))).to.eql(true);
    expect(fs.existsSync(path.join(tempControlsDir, 'SV-205846.rb'))).to.eql(true);
    expect(fs.existsSync(path.join(tempControlsDir, 'SV-205657.rb'))).to.eql(true);
    expect(fs.existsSync(path.join(tempControlsDir, 'SV-205661.rb'))).to.eql(true);

    // The original legacy control filenames should no longer exist
    expect(fs.existsSync(path.join(tempControlsDir, 'V-93369.rb'))).to.eql(false);
    expect(fs.existsSync(path.join(tempControlsDir, 'V-93205.rb'))).to.eql(false);
    expect(fs.existsSync(path.join(tempControlsDir, 'V-93207.rb'))).to.eql(false);
    expect(fs.existsSync(path.join(tempControlsDir, 'V-93473.rb'))).to.eql(false);
    expect(fs.existsSync(path.join(tempControlsDir, 'V-93461.rb'))).to.eql(false);

    const backupDir = path.join(tempWorkspace.name, 'oldControls');
    const originalFiles = fs.readdirSync(sourceControlsDir);
    expect(new Set(fs.readdirSync(backupDir))).toEqual(new Set(originalFiles));
    for (const file of originalFiles) {
      expect(fs.readFileSync(path.join(backupDir, file)), file).toEqual(fs.readFileSync(path.join(sourceControlsDir, file)));
    }
  });

  it('should rename legacy controls to the new XCCDF control ids using --inspecPath', async () => {
    const tempWorkspace = createTempWorkspace();
    const sourceControlsDir = path.resolve('./test/sample_data/inspec/json/profile_and_controls/windows_server_2019_v1r3_mini_controls');
    const tempControlsDir = path.join(tempWorkspace.name, 'profile with spaces', 'controls');

    fs.cpSync(sourceControlsDir, tempControlsDir, { recursive: true });

    const { error, stderr } = await runCommand<{ name: string }>([
      'generate update_controls4delta',
      '-I',
      'cinc-auditor',
      '-X',
      path.resolve('./test/sample_data/xccdf/stigs/Windows_Server_2019_V3R2_xccdf.xml'),
      '-c',
      `"${tempControlsDir}"`,
      '--no-backupControls',
    ]);

    expect(error, stderr).toBeUndefined();
    expect(stderr).toBe('');

    const fileCount = fs.readdirSync(tempControlsDir).length;
    expect(fileCount).to.eql(5);

    expect(fs.existsSync(path.join(tempControlsDir, 'SV-205844.rb'))).to.eql(true);
    expect(fs.existsSync(path.join(tempControlsDir, 'SV-205845.rb'))).to.eql(true);
    expect(fs.existsSync(path.join(tempControlsDir, 'SV-205846.rb'))).to.eql(true);
    expect(fs.existsSync(path.join(tempControlsDir, 'SV-205657.rb'))).to.eql(true);
    expect(fs.existsSync(path.join(tempControlsDir, 'SV-205661.rb'))).to.eql(true);

    expect(fs.existsSync(path.join(tempControlsDir, 'V-93369.rb'))).to.eql(false);
    expect(fs.existsSync(path.join(tempControlsDir, 'V-93205.rb'))).to.eql(false);
    expect(fs.existsSync(path.join(tempControlsDir, 'V-93207.rb'))).to.eql(false);
    expect(fs.existsSync(path.join(tempControlsDir, 'V-93473.rb'))).to.eql(false);
    expect(fs.existsSync(path.join(tempControlsDir, 'V-93461.rb'))).to.eql(false);
  });

  itOnWindows('should report Windows shell metacharacters before generating an inspec summary with --inspecPath', async () => {
    const tempWorkspace = createTempWorkspace();
    const sourceControlsDir = path.resolve('./test/sample_data/inspec/json/profile_and_controls/windows_server_2019_v1r3_mini_controls');
    const profileDir = path.join(tempWorkspace.name, 'profile&ver');
    const tempControlsDir = path.join(profileDir, 'controls');

    fs.mkdirSync(profileDir);
    fs.cpSync(sourceControlsDir, tempControlsDir, { recursive: true });

    const { stderr } = await runCommand<{ name: string }>([
      'generate update_controls4delta',
      '-I',
      'cinc-auditor',
      '-X',
      path.resolve('./test/sample_data/xccdf/stigs/Windows_Server_2019_V3R2_xccdf.xml'),
      '-c',
      tempControlsDir,
      '--no-backupControls',
    ]);

    expect(stderr).to.match(/Unsafe cmd\.exe shell characters/);
  });
});
