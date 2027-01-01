import * as vscode from 'vscode';
import * as os from 'os';
import * as path from 'path';
import * as fs from 'fs';
import * as cp from 'child_process';
import * as https from 'https';
import { macStandaloneExecutable, manualCommand, sindarinDownloadUrls, updateCommand, withDotnetOnPath } from './platform';

type SindarinMode =
	| 'interpret'
	| 'walk'
	| 'update'
	| 'manual';

/** Nimloth download page, offered when automatic installation is declined or unavailable. */
const NIMLOTH_DOWNLOAD_URL = 'https://www.nimloth.app/downloads';

/** Official Microsoft script for installing the .NET runtime without sudo. */
const DOTNET_INSTALL_SCRIPT_URL = 'https://dot.net/v1/dotnet-install.sh';

/**
 * Known dotnet CLI locations on macOS.
 * VS Code opened from the Dock does not inherit the full shell PATH, so the
 * system-level PATH search misses dotnet even when it is installed.
 * Listed in order of preference (most common first).
 */
const DOTNET_KNOWN_PATHS_MACOS = [
	'/usr/local/bin/dotnet',                          // Intel, official installer symlink
	'/opt/homebrew/bin/dotnet',                       // Apple Silicon, Homebrew
	path.join(os.homedir(), '.dotnet', 'dotnet'),    // dotnet-install.sh default (~/.dotnet)
	'/usr/local/share/dotnet/dotnet',                 // Intel, official installer direct
];

let outputChannel: vscode.OutputChannel;

function getOutputChannel(): vscode.OutputChannel {
	if (!outputChannel) {
		outputChannel = vscode.window.createOutputChannel('Sindarin');
	}
	return outputChannel;
}

export function activate(context: vscode.ExtensionContext): void {
	getOutputChannel().appendLine('Sindarin extension activated.');

	const modes: SindarinMode[] = [
		'interpret',
		'walk',
		'update',
		'manual',
	];
	for (const mode of modes) {
		context.subscriptions.push(
			vscode.commands.registerCommand(`sindarin-lang.${mode}`, () => runSindarin(mode)),
		);
	}
}

export function deactivate(): void {
	/* nothing to clean up */
}

/**
 * Describes how to launch the Sindarin program on the current platform.
 * `command` + `prefixArgs` are passed to a shell task; `folder` (when known)
 * is the directory that contains the Sindarin installation.
 */
interface SindarinLauncher {
	command: string;
	prefixArgs: string[];
	folder: string | undefined;
}

function defaultSindarinFolder(): string {
	return process.platform === 'win32'
		? 'C:\\Sindarin'
		: path.join(os.homedir(), 'Sindarin');
}

function executableName(): string {
	return process.platform === 'win32' ? 'Sindarin.exe' : 'Sindarin';
}

/** Looks up an executable on PATH without running it. */
function findOnPath(name: string): string | undefined {
	const pathEnv = process.env.PATH ?? '';
	const exts = process.platform === 'win32'
		? (process.env.PATHEXT ?? '.EXE;.CMD;.BAT;.COM').split(';')
		: [''];
	for (const dir of pathEnv.split(path.delimiter)) {
		if (!dir) {
			continue;
		}
		for (const ext of exts) {
			const candidate = path.join(dir, name + ext);
			if (fs.existsSync(candidate)) {
				return candidate;
			}
		}
	}
	return undefined;
}

/**
 * Finds the dotnet CLI executable.
 * Checks the system PATH first; on macOS, also checks known installation
 * paths for when VS Code is opened from the Dock (no full shell PATH).
 * With `majorVersion`, skips every dotnet that lacks that runtime: an older
 * dotnet on PATH must not hide the one installed in ~/.dotnet.
 */
function findDotnet(majorVersion?: number): string | undefined {
	const onPath = findOnPath('dotnet');
	const candidates = [
		...(onPath ? [onPath] : []),
		...(process.platform === 'darwin' ? DOTNET_KNOWN_PATHS_MACOS.filter(p => fs.existsSync(p)) : []),
	];
	return candidates.find(p => majorVersion === undefined || isRuntimeInstalled(p, majorVersion));
}

/**
 * Resolves how Sindarin should be invoked, in priority order:
 *   1. the `sindarin.executablePath` setting, if it points to an existing file;
 *   2. `Sindarin` available on the system PATH;
 *   3. the default install folder (C:\Sindarin or ~/Sindarin).
 * Returns `undefined` when no installation can be located.
 */
function resolveSindarin(): SindarinLauncher | undefined {
	const isMac = process.platform === 'darwin';
	const configured = vscode.workspace
		.getConfiguration('sindarin')
		.get<string>('executablePath', '')
		.trim();

	if (configured) {
		const resolved = configured.startsWith('~')
			? path.join(os.homedir(), configured.slice(1))
			: configured;
		if (fs.existsSync(resolved)) {
			return makeLauncher(resolved, isMac);
		}
		getOutputChannel().appendLine(`Configured Sindarin path does not exist: ${resolved}`);
	}

	const onPath = findOnPath(executableName());
	if (onPath) {
		return makeLauncher(onPath, isMac);
	}

	const folder = defaultSindarinFolder();
	// On macOS the self-contained package has the executable; the portable one only has the .dll.
	const names = isMac ? [executableName(), 'Sindarin.dll'] : [executableName()];
	for (const name of names) {
		const exe = path.join(folder, name);
		if (fs.existsSync(exe)) {
			return makeLauncher(exe, isMac);
		}
	}

	return undefined;
}

function makeLauncher(executable: string, isMac: boolean): SindarinLauncher {
	const folder = path.dirname(executable);
	const standalone = isMac ? macStandaloneExecutable(executable, fs.existsSync) : undefined;
	if (standalone) {
		return { command: standalone, prefixArgs: [], folder };
	}
	if (isMac && executable.toLowerCase().endsWith('.dll')) {
		// Use the absolute dotnet path so VS Code opened from the Dock works.
		// Falls back to the plain 'dotnet' string if not found yet; ensureMacOsRuntime
		// will handle the "not found" case before the task is launched.
		const dotnet = findDotnet() ?? 'dotnet';
		return { command: dotnet, prefixArgs: [executable], folder };
	}
	return { command: executable, prefixArgs: [], folder };
}

// ─── .NET runtime detection & installation (macOS only) ──────────────────────

interface RuntimeFramework {
	name: string;
	version: string;
}

/**
 * Reads the required .NET runtime version from `Sindarin.runtimeconfig.json`
 * which lives next to `Sindarin.dll` and is generated at publish time.
 */
function readRequiredRuntime(dllPath: string): RuntimeFramework | undefined {
	const configPath = dllPath.replace(/\.dll$/i, '.runtimeconfig.json');
	if (!fs.existsSync(configPath)) {
		return undefined;
	}
	try {
		const config = JSON.parse(fs.readFileSync(configPath, 'utf8')) as {
			runtimeOptions?: { framework?: RuntimeFramework };
		};
		return config.runtimeOptions?.framework;
	} catch {
		return undefined;
	}
}

/**
 * Returns true if the given major .NET version is already installed.
 * Uses `dotnet --list-runtimes` which is fast (< 200 ms).
 */
function isRuntimeInstalled(dotnetPath: string, majorVersion: number): boolean {
	try {
		const result = cp.spawnSync(dotnetPath, ['--list-runtimes'], {
			encoding: 'utf8',
			timeout: 5000,
		});
		return (result.stdout ?? '').split('\n').some(line =>
			line.startsWith(`Microsoft.NETCore.App ${majorVersion}.`),
		);
	} catch {
		return false;
	}
}

/**
 * Runs the official Microsoft dotnet-install.sh script in a visible VS Code
 * terminal task so the user can follow progress.
 * The script installs the runtime to ~/.dotnet without requiring sudo.
 */
async function installDotnetRuntime(majorVersion: number): Promise<boolean> {
	const taskName = `Install .NET ${majorVersion} runtime`;
	const script =
		`set -o pipefail; curl -fsSL ${DOTNET_INSTALL_SCRIPT_URL}` +
		` | bash -s -- --runtime dotnet --channel ${majorVersion}.0`;

	const task = new vscode.Task(
		{ type: 'sindarin-dotnet-install' },
		vscode.TaskScope.Workspace,
		taskName,
		'sindarin',
		// bash explicitly: pipefail makes a failed download fail the task.
		new vscode.ShellExecution('/bin/bash', ['-c', script]),
	);

	await vscode.tasks.executeTask(task);

	return new Promise<boolean>(resolve => {
		// 5-minute safety timeout
		const timer = setTimeout(() => {
			disposable.dispose();
			resolve(false);
		}, 300_000);

		const disposable = vscode.tasks.onDidEndTaskProcess(e => {
			if (e.execution.task.name !== taskName) {
				return;
			}
			clearTimeout(timer);
			disposable.dispose();
			if (e.exitCode === 0) {
				vscode.window.showInformationMessage(
					`.NET ${majorVersion} runtime installed successfully.`,
				);
				resolve(true);
			} else {
				vscode.window.showErrorMessage(
					`Failed to install .NET ${majorVersion} runtime. ` +
					`Please install it manually from https://dotnet.microsoft.com/download/dotnet/${majorVersion}.0`,
				);
				resolve(false);
			}
		});
	});
}

/**
 * Checks that the .NET runtime required by Sindarin is available on macOS.
 * The required version is read from `Sindarin.runtimeconfig.json` so this
 * check stays correct automatically when Sindarin targets a newer .NET.
 *
 * If dotnet is missing entirely, or the required runtime version is not
 * installed, the user is offered two options:
 *   - "Install automatically" — runs dotnet-install.sh (no sudo required)
 *   - "Download page"         — opens the official .NET download page
 *
 * Returns the dotnet that has the runtime, or undefined when the user should
 * take action first.
 */
async function ensureMacOsRuntime(dllPath: string): Promise<string | undefined> {
	const required = readRequiredRuntime(dllPath);
	const majorVersion = required ? parseInt(required.version.split('.')[0], 10) : 10;

	const found = findDotnet(majorVersion);
	if (found) {
		return found;
	}

	const choice = await vscode.window.showErrorMessage(
		`The .NET ${majorVersion} runtime is required to run Sindarin on macOS but was not found.`,
		'Install automatically',
		'Download page',
	);
	if (choice === 'Download page') {
		vscode.env.openExternal(
			vscode.Uri.parse(`https://dotnet.microsoft.com/en-us/download/dotnet/${majorVersion}.0`),
		);
		return undefined;
	}
	if (choice !== 'Install automatically' || !(await installDotnetRuntime(majorVersion))) {
		return undefined;
	}

	const installed = findDotnet(majorVersion);
	if (!installed) {
		vscode.window.showErrorMessage(
			`The .NET ${majorVersion} runtime was installed but could not be found. Restart VS Code and try again.`,
		);
	}
	return installed;
}

// ─────────────────────────────────────────────────────────────────────────────

// ─── Sindarin program detection & installation ───────────────────────────────

/** The server has no such file. */
class NotFoundError extends Error {}

/** Downloads a file over HTTPS, following redirects and reporting progress. */
function downloadFile(
	url: string,
	dest: string,
	onProgress?: (received: number, total: number) => void,
): Promise<void> {
	return new Promise((resolve, reject) => {
		const file = fs.createWriteStream(dest);

		const cleanupAndReject = (err: Error): void => {
			file.close();
			fs.unlink(dest, () => reject(err));
		};

		const request = (currentUrl: string, redirects: number): void => {
			if (redirects > 5) {
				cleanupAndReject(new Error('Too many redirects'));
				return;
			}
			https
				.get(currentUrl, response => {
					const status = response.statusCode ?? 0;
					if (status >= 300 && status < 400 && response.headers.location) {
						response.resume();
						request(new URL(response.headers.location, currentUrl).toString(), redirects + 1);
						return;
					}
					if (status !== 200) {
						response.resume();
						const text = `Download failed: HTTP ${status}`;
						cleanupAndReject(status === 404 ? new NotFoundError(text) : new Error(text));
						return;
					}
					const total = parseInt(response.headers['content-length'] ?? '0', 10);
					let received = 0;
					response.on('data', (chunk: Buffer) => {
						received += chunk.length;
						onProgress?.(received, total);
					});
					response.pipe(file);
					file.on('finish', () => file.close(err => (err ? reject(err) : resolve())));
				})
				.on('error', cleanupAndReject);
		};

		request(url, 0);
	});
}

/** Downloads the first URL that exists: a package not released yet falls back to the next one. */
async function downloadFirstAvailable(
	urls: string[],
	dest: string,
	onProgress?: (received: number, total: number) => void,
): Promise<void> {
	for (const [index, url] of urls.entries()) {
		try {
			await downloadFile(url, dest, onProgress);
			return;
		} catch (err) {
			if (!(err instanceof NotFoundError) || index === urls.length - 1) {
				throw err;
			}
		}
	}
}

/** Extracts a .zip into the destination folder using platform-native tools. */
function extractZip(zipPath: string, destFolder: string): void {
	fs.mkdirSync(destFolder, { recursive: true });

	const result =
		process.platform === 'win32'
			? cp.spawnSync('powershell', [
					'-NoProfile',
					'-ExecutionPolicy',
					'Bypass',
					'-Command',
					`Expand-Archive -LiteralPath '${zipPath.replace(/'/g, "''")}'` +
						` -DestinationPath '${destFolder.replace(/'/g, "''")}' -Force`,
				])
			: cp.spawnSync('unzip', ['-o', zipPath, '-d', destFolder]);

	if (result.status !== 0) {
		const detail =
			(result.stderr && result.stderr.toString().trim()) ||
			result.error?.message ||
			`exit code ${result.status}`;
		throw new Error(`Extraction failed: ${detail}`);
	}
}

/**
 * Downloads and installs Sindarin into the default folder, with a progress
 * notification. Returns true on success.
 */
async function installSindarin(): Promise<boolean> {
	const urls = sindarinDownloadUrls(process.platform, process.arch);
	if (urls.length === 0) {
		vscode.window.showErrorMessage(
			`Automatic installation is not available for your platform (${process.platform}/${process.arch}). ` +
				`Please download Sindarin manually from ${NIMLOTH_DOWNLOAD_URL}`,
		);
		return false;
	}

	const folder = defaultSindarinFolder();
	const zipPath = path.join(os.tmpdir(), `sindarin-${Date.now()}.zip`);

	try {
		await vscode.window.withProgress(
			{
				location: vscode.ProgressLocation.Notification,
				title: 'Installing Sindarin',
				cancellable: false,
			},
			async progress => {
				progress.report({ message: 'Downloading…' });
				let lastPct = 0;
				await downloadFirstAvailable(urls, zipPath, (received, total) => {
					if (total > 0) {
						const pct = Math.floor((received / total) * 100);
						if (pct >= lastPct + 5) {
							progress.report({ message: `Downloading… ${pct}%` });
							lastPct = pct;
						}
					}
				});
				progress.report({ message: 'Extracting…' });
				extractZip(zipPath, folder);
				// A zip made on Windows carries no execute permission.
				const executable = path.join(folder, executableName());
				if (process.platform !== 'win32' && fs.existsSync(executable)) {
					fs.chmodSync(executable, 0o755);
				}
			},
		);
		vscode.window.showInformationMessage(`Sindarin installed to ${folder}.`);
		return true;
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		getOutputChannel().appendLine(`Sindarin installation failed: ${message}`);
		vscode.window.showErrorMessage(
			`Sindarin installation failed: ${message}. ` +
				`You can download it manually from ${NIMLOTH_DOWNLOAD_URL}`,
		);
		return false;
	} finally {
		if (fs.existsSync(zipPath)) {
			fs.unlinkSync(zipPath);
		}
	}
}

/**
 * Shown when Sindarin cannot be located. Offers automatic installation or
 * the Nimloth download page. Returns true when Sindarin was just installed
 * and the caller should re-resolve and continue.
 */
async function promptInstallSindarin(): Promise<boolean> {
	const install = 'Install automatically';
	const download = 'Download page';
	const choice = await vscode.window.showErrorMessage(
		`Sindarin was not found (default folder: ${defaultSindarinFolder()}). ` +
			'Install it automatically, or set "sindarin.executablePath" in your settings.',
		install,
		download,
	);

	if (choice === install) {
		return installSindarin();
	}
	if (choice === download) {
		vscode.env.openExternal(vscode.Uri.parse(NIMLOTH_DOWNLOAD_URL));
	}
	return false;
}

// ─────────────────────────────────────────────────────────────────────────────

/** Ensures there is a saved `.sin` document and returns its path. */
async function resolveActiveSinFile(): Promise<string | undefined> {
	const editor = vscode.window.activeTextEditor;
	if (!editor) {
		vscode.window.showErrorMessage('Open a Sindarin inscription (.sin) first.');
		return undefined;
	}

	const doc = editor.document;
	if (doc.isUntitled) {
		vscode.window.showErrorMessage('Save your inscription with a .sin extension before running Sindarin.');
		return undefined;
	}

	if (doc.languageId !== 'sindarin' && path.extname(doc.fileName).toLowerCase() !== '.sin') {
		vscode.window.showErrorMessage('The active file is not a Sindarin inscription (.sin).');
		return undefined;
	}

	if (doc.isDirty && !(await doc.save())) {
		vscode.window.showErrorMessage('Could not save the inscription. Save it and try again.');
		return undefined;
	}

	return doc.uri.fsPath;
}

function buildArgs(mode: SindarinMode, fileName: string | undefined): string[] {
	switch (mode) {
		case 'interpret':
		case 'walk':
			return [fileName as string, `--${mode}`, '--all', '--code'];
		case 'update':
			return ['--update', '--code'];
		case 'manual':
			return ['--manual'];
	}
}

/**
 * On Linux/macOS an update may require running the bundled installer instead
 * of Sindarin's own `--update`. The installer is needed only when Sindarin
 * left a `needtoUpdate.txt` marker in its install folder.
 */
function installerOverride(
	launcher: SindarinLauncher,
): { command: string; args: string[] } | undefined {
	if (process.platform === 'win32' || !launcher.folder) {
		return undefined;
	}
	const marker = path.join(launcher.folder, 'needtoUpdate.txt');
	if (!fs.existsSync(marker)) {
		return undefined;
	}

	const isMac = process.platform === 'darwin';
	const installer = path.join(
		launcher.folder,
		'sindarininstaller',
		isMac ? 'SindarinInstaller.dll' : 'SindarinInstaller',
	);
	if (!fs.existsSync(installer)) {
		return undefined;
	}

	if (isMac) {
		const dotnet = launcher.prefixArgs.length > 0 ? launcher.command : findDotnet() ?? 'dotnet';
		return { command: dotnet, args: [installer, launcher.folder] };
	}
	return { command: installer, args: [launcher.folder] };
}

async function runSindarin(mode: SindarinMode): Promise<void> {
	let launcher = resolveSindarin();
	if (!launcher) {
		const installed = await promptInstallSindarin();
		if (!installed) {
			return;
		}
		launcher = resolveSindarin();
		if (!launcher) {
			vscode.window.showErrorMessage(
				`Sindarin was installed but could not be located in ${defaultSindarinFolder()}. ` +
					'You may need to set "sindarin.executablePath" in your settings.',
			);
			return;
		}
	}

	// macOS, portable package: use a dotnet that has the required runtime.
	let env: { [key: string]: string } | undefined;
	if (process.platform === 'darwin' && launcher.prefixArgs.length > 0) {
		const dotnet = await ensureMacOsRuntime(launcher.prefixArgs[0]);
		if (!dotnet) {
			return;
		}
		launcher = { ...launcher, command: dotnet };
		// Sindarin starts its updater as plain "dotnet", which ~/.dotnet does not put on PATH.
		env = withDotnetOnPath(dotnet, process.env.PATH);
	}

	let cwd: string | undefined;
	let fileName: string | undefined;
	if (mode === 'interpret' || mode === 'walk') {
		const file = await resolveActiveSinFile();
		if (!file) {
			return;
		}
		fileName = path.basename(file);
		cwd = path.dirname(file);
	}

	let command = launcher.command;
	let args = [...launcher.prefixArgs, ...buildArgs(mode, fileName)];

	if (mode === 'update') {
		const override = installerOverride(launcher);
		if (override) {
			command = override.command;
			args = override.args;
		}
	}

	let execution: vscode.ShellExecution | vscode.ProcessExecution;
	if (mode === 'update' && process.platform !== 'win32') {
		const update = updateCommand(command, args);
		execution = new vscode.ProcessExecution(update.command, update.args, { cwd, env });
	} else if (mode === 'manual' && process.platform === 'linux') {
		const manual = manualCommand(command, args);
		execution = new vscode.ProcessExecution(manual.command, manual.args, { cwd, env });
	} else {
		execution = new vscode.ShellExecution(command, args, { cwd, env });
	}
	const task = new vscode.Task(
		{ type: 'sindarin', mode },
		vscode.TaskScope.Workspace,
		`Sindarin ${mode}`,
		'sindarin',
		execution,
	);

	try {
		await vscode.tasks.executeTask(task);
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		getOutputChannel().appendLine(`Failed to run Sindarin ${mode}: ${message}`);
		vscode.window.showErrorMessage(`Failed to run Sindarin ${mode}: ${message}`);
	}
}
