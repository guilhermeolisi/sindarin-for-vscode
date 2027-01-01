import * as path from 'path';

/** Base URL of the Azure blob that hosts the latest Sindarin release archives. */
export const SINDARIN_RELEASE_BASE = 'https://nimlothrelease.blob.core.windows.net/sindarinrelease';

/**
 * Release archives for a platform and architecture, in order of preference;
 * empty when no prebuilt package is available.
 *
 * Apple silicon has a self-contained package, which needs no .NET runtime. The
 * portable macOS package works on Intel and, with .NET installed, on Apple
 * silicon too, so it is the fallback.
 */
export function sindarinDownloadUrls(platform: string, arch: string): string[] {
	const packages: { [key: string]: string[] } = {
		'win32-x64': ['windows-x64'],
		'win32-ia32': ['windows-x86'],
		'win32-arm64': ['windows-arm64'],
		'linux-x64': ['linux-x64'],
		'darwin-x64': ['macos-x64'],
		'darwin-arm64': ['macos-arm64-standalone', 'macos-x64'],
	};
	return (packages[`${platform}-${arch}`] ?? []).map(name => `${SINDARIN_RELEASE_BASE}/Sindarin-${name}.zip`);
}

/**
 * For a `.dll` of a self-contained macOS install, the executable next to it:
 * that package cannot be started with `dotnet Sindarin.dll`.
 */
export function macStandaloneExecutable(
	file: string,
	exists: (file: string) => boolean,
): string | undefined {
	if (!file.toLowerCase().endsWith('.dll')) {
		return undefined;
	}
	const executable = file.slice(0, -'.dll'.length);
	return exists(executable) ? executable : undefined;
}

/** Environment that lets a child process find this dotnet by name. */
export function withDotnetOnPath(dotnet: string, currentPath: string | undefined): { [key: string]: string } {
	const folder = path.posix.dirname(dotnet);
	return { PATH: currentPath ? `${folder}:${currentPath}` : folder };
}

/**
 * Runs the command, then waits for the updater it leaves behind. Sindarin starts
 * AutoUpdaterConsole and exits, so that its files can be replaced. VS Code closes
 * the task terminal as soon as the command ends, which kills the updater before
 * it installs anything.
 *
 * `-g 0` limits the search to this task, and the brackets keep the pattern from
 * matching this script itself. Its arguments can still match, when the install
 * path has that name, and only the macOS pgrep leaves its caller out: `$$` does it
 * everywhere.
 */
const WAIT_FOR_UPDATER =
	'"$@"; status=$?; ' +
	"while pgrep -g 0 -f '[A]utoUpdaterConsole' 2>/dev/null | grep -qvx \"$$\"; do sleep 1; done; " +
	'exit $status';

/**
 * Linux command line that opens the manual in a session of its own. Sindarin starts
 * the PDF reader and exits. VS Code then closes the task terminal, and the hangup
 * signal reaches every process left in the terminal session, the reader included.
 *
 * Without setsid, the manual opens as before.
 */
const OPEN_IN_NEW_SESSION = 'if command -v setsid >/dev/null 2>&1; then exec setsid -w "$@"; fi; exec "$@"';

/** Linux command line that leaves the PDF reader open after the terminal closes. */
export function manualCommand(command: string, args: string[]): { command: string; args: string[] } {
	return { command: '/bin/sh', args: ['-c', OPEN_IN_NEW_SESSION, 'sindarin-manual', command, ...args] };
}

/** Linux/macOS command line that keeps the terminal open until the update is installed. */
export function updateCommand(command: string, args: string[]): { command: string; args: string[] } {
	return { command: '/bin/sh', args: ['-c', WAIT_FOR_UPDATER, 'sindarin-update', command, ...args] };
}
