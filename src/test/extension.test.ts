import * as assert from 'assert';
import * as vscode from 'vscode';

const EXTENSION_ID = 'sindarincorp.sindarin-lang';
const COMMANDS = [
	'sindarin-lang.interpret',
	'sindarin-lang.walk',
	'sindarin-lang.update',
	'sindarin-lang.manual',
];

suite('Sindarin extension', () => {
	test('extension is present', () => {
		assert.ok(vscode.extensions.getExtension(EXTENSION_ID));
	});

	test('activates and registers all commands', async () => {
		await vscode.extensions.getExtension(EXTENSION_ID)?.activate();
		const registered = await vscode.commands.getCommands(true);
		for (const command of COMMANDS) {
			assert.ok(registered.includes(command), `missing command: ${command}`);
		}
	});

	// No Linux, Ctrl+Shift+U e a entrada de caractere Unicode do sistema: o texto digitado depois entrava na inscricao.
	test('the Update shortcut on Linux is not the Unicode input of the system', () => {
		const keys: { command: string; key: string; linux?: string }[] =
			vscode.extensions.getExtension(EXTENSION_ID)?.packageJSON?.contributes?.keybindings ?? [];
		const update = keys.find(k => k.command === 'sindarin-lang.update');

		assert.strictEqual(update?.key, 'ctrl+shift+u');
		assert.strictEqual(update?.linux, 'ctrl+alt+u');
		for (const k of keys) {
			assert.notStrictEqual(k.linux ?? k.key, 'ctrl+shift+u', `${k.command} on Linux`);
		}
	});

	// O Telchar saiu da CLI publicada do Sindarin (E322): ele roda no Nimloth e no add-on do agente de IA, e um
	// comando que ainda o chamasse so receberia a recusa da CLI.
	test('offers no Telchar command', async () => {
		const extension = vscode.extensions.getExtension(EXTENSION_ID);
		await extension?.activate();
		const removed = ['sindarin-lang.telchar', 'sindarin-lang.telcharNoInstrument'];

		const registered = await vscode.commands.getCommands(true);
		const contributed: { command: string }[] = extension?.packageJSON?.contributes?.commands ?? [];

		assert.ok(contributed.length > 0, 'the manifest must contribute commands');
		for (const command of removed) {
			assert.ok(!registered.includes(command), `registered command: ${command}`);
			assert.ok(!contributed.some((c) => c.command === command), `manifest command: ${command}`);
		}
	});
});
