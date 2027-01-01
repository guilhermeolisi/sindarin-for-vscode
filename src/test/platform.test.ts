import * as assert from 'assert';
import * as cp from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import {
	macStandaloneExecutable,
	manualCommand,
	SINDARIN_RELEASE_BASE,
	sindarinDownloadUrls,
	updateCommand,
	withDotnetOnPath,
} from '../platform';

suite('Platform packages', () => {
	test('Apple silicon prefers the self-contained package and falls back to the portable one', () => {
		assert.deepStrictEqual(sindarinDownloadUrls('darwin', 'arm64'), [
			`${SINDARIN_RELEASE_BASE}/Sindarin-macos-arm64-standalone.zip`,
			`${SINDARIN_RELEASE_BASE}/Sindarin-macos-x64.zip`,
		]);
	});

	test('the other platforms keep their package', () => {
		const expected: [string, string, string][] = [
			['darwin', 'x64', 'macos-x64'],
			['linux', 'x64', 'linux-x64'],
			['win32', 'x64', 'windows-x64'],
			['win32', 'ia32', 'windows-x86'],
			['win32', 'arm64', 'windows-arm64'],
		];
		for (const [platform, arch, name] of expected) {
			assert.deepStrictEqual(sindarinDownloadUrls(platform, arch), [`${SINDARIN_RELEASE_BASE}/Sindarin-${name}.zip`]);
		}
		assert.deepStrictEqual(sindarinDownloadUrls('linux', 'arm64'), []);
	});

	test('a self-contained install runs its executable, a portable one does not', () => {
		const dll = '/Users/u/Sindarin/Sindarin.dll';
		assert.strictEqual(macStandaloneExecutable(dll, f => f === '/Users/u/Sindarin/Sindarin'), '/Users/u/Sindarin/Sindarin');
		assert.strictEqual(macStandaloneExecutable(dll, () => false), undefined);
		assert.strictEqual(macStandaloneExecutable('/Users/u/Sindarin/Sindarin', () => true), undefined);
	});

	test('the dotnet folder goes first on PATH', () => {
		assert.deepStrictEqual(withDotnetOnPath('/Users/u/.dotnet/dotnet', '/usr/bin:/bin'), {
			PATH: '/Users/u/.dotnet:/usr/bin:/bin',
		});
		assert.deepStrictEqual(withDotnetOnPath('/Users/u/.dotnet/dotnet', undefined), { PATH: '/Users/u/.dotnet' });
	});

	test('the update command ends after the updater does, with the exit code of Sindarin', function () {
		if (process.platform === 'win32') {
			this.skip();
		}
		this.timeout(20000);
		const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'sindarin update '));
		try {
			const updater = path.join(folder, 'AutoUpdaterConsole');
			const program = path.join(folder, 'program');
			const installed = path.join(folder, 'installed');
			fs.writeFileSync(updater, '#!/bin/sh\nsleep 2\ntouch "$1"\n', { mode: 0o755 });
			fs.writeFileSync(program, '#!/bin/sh\n"$1" "$2" >/dev/null 2>&1 &\nexit 3\n', { mode: 0o755 });

			const update = updateCommand(program, [updater, installed]);
			// Its own process group, as in a VS Code terminal.
			const result = cp.spawnSync(update.command, update.args, { detached: true } as cp.SpawnSyncOptions);

			assert.strictEqual(result.status, 3);
			assert.ok(fs.existsSync(installed), 'the command ended before the updater');
		} finally {
			fs.rmSync(folder, { recursive: true, force: true });
		}
	});

	test('the manual stays open after the terminal closes, with the exit code of Sindarin', async function () {
		if (process.platform !== 'linux') {
			this.skip();
		}
		this.timeout(20000);
		const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'sindarin manual '));
		try {
			const reader = path.join(folder, 'reader');
			const program = path.join(folder, 'program');
			fs.writeFileSync(reader, '#!/bin/sh\nsleep 2\ntouch "$1"\n', { mode: 0o755 });
			fs.writeFileSync(program, '#!/bin/sh\n"$1" "$2" &\nexit 3\n', { mode: 0o755 });

			// `script` gives the command a real terminal, and closes it when the command ends.
			const runInTerminal = (command: string, args: string[]): number | null => {
				const line = [command, ...args].map(a => `'${a.replace(/'/g, "'\\''")}'`).join(' ');
				const shell = { ...process.env, SHELL: '/bin/sh' };
				return cp.spawnSync('script', ['-qefc', `exec ${line}`, '/dev/null'], { env: shell, stdio: 'ignore' }).status;
			};
			const closed = path.join(folder, 'closed');
			const open = path.join(folder, 'open');
			const manual = manualCommand(program, [reader, open]);

			assert.strictEqual(runInTerminal(program, [reader, closed]), 3);
			assert.strictEqual(runInTerminal(manual.command, manual.args), 3);
			await new Promise(resolve => setTimeout(resolve, 4000));

			assert.ok(!fs.existsSync(closed), 'the terminal of this test does not close its processes');
			assert.ok(fs.existsSync(open), 'the reader closed with the terminal');
		} finally {
			fs.rmSync(folder, { recursive: true, force: true });
		}
	});
});
