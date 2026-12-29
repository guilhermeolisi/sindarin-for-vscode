import * as assert from 'assert';
import { macStandaloneExecutable, SINDARIN_RELEASE_BASE, sindarinDownloadUrls, withDotnetOnPath } from '../platform';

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
});
