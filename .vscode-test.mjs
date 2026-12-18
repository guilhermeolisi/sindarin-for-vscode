import { defineConfig } from '@vscode/test-cli';

export default defineConfig({
	files: 'out/test/**/*.test.js',
	// On a Linux machine without a display, VS Code runs without a window.
	launchArgs: process.platform === 'linux' && !process.env.DISPLAY && !process.env.WAYLAND_DISPLAY
		? ['--ozone-platform=headless', '--disable-gpu']
		: [],
});
