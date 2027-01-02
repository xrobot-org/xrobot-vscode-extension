import * as assert from 'assert';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { pickLeaveLocalTargets } from '../../providers/viewProviders';

// Runs inside VS Code (`npm run test:vscode`), without a workspace folder.
suite('Extension', () => {
	test('activates and registers its commands', async () => {
		const extension = vscode.extensions.getExtension('XRobot.xrobot');
		assert.ok(extension);
		await extension.activate();
		const commands = await vscode.commands.getCommands(true);
		for (const id of [
			'xrobot.selectProduct',
			'xrobot.addModuleInstance',
			'xrobot.editModuleInstance',
			'xrobot.deleteModuleInstance',
			'xrobot.addRepo',
			'xrobot.editRepoVersion',
			'xrobot.deleteRepo',
			'xrobot.addSource',
			'xrobot.editSourceUrl',
			'xrobot.editSourcePriority',
			'xrobot.deleteSource',
		]) {
			assert.ok(commands.includes(id), id);
		}
	});

	test('commands started without a target and without a BSP do nothing', async () => {
		for (const id of ['xrobot.deleteRepo', 'xrobot.deleteSource', 'xrobot.deleteModuleInstance', 'xrobot.editSourcePriority']) {
			await vscode.commands.executeCommand(id);
		}
	});

	test('leave-local picker offers only xrobot.lock remote Modules and excludes unlocked requests', async () => {
		const bspDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xrobot-ext-host-leave-local-'));
		const origShowQuickPick = vscode.window.showQuickPick;
		try {
			fs.mkdirSync(path.join(bspDir, 'Modules'), { recursive: true });
			fs.writeFileSync(
				path.join(bspDir, 'Modules', 'modules.yaml'),
				'xrobot: 1.0.2\nmodules:\n- xrobot-org/BlinkLED@same-or-dev\n- xrobot-org/UnlockedNewModule@same-or-dev\n- path: Modules/local/Heartbeat\n',
				'utf8',
			);
			fs.writeFileSync(
				path.join(bspDir, 'xrobot.lock'),
				'version: 1\nmodules:\n  xrobot-org/BlinkLED:\n    commit: 0123456789abcdef0123456789abcdef01234567\n',
				'utf8',
			);

			let offeredLabels: string[] = [];
			(vscode.window as unknown as { showQuickPick: typeof vscode.window.showQuickPick }).showQuickPick = (async (
				items: readonly vscode.QuickPickItem[],
			) => {
				offeredLabels = items.map((item) => item.label);
				return items as vscode.QuickPickItem[];
			}) as unknown as typeof vscode.window.showQuickPick;

			const selected = await pickLeaveLocalTargets(bspDir);
			assert.deepStrictEqual(offeredLabels, ['xrobot-org/BlinkLED']);
			assert.deepStrictEqual(selected, ['xrobot-org/BlinkLED']);
		} finally {
			(vscode.window as unknown as { showQuickPick: typeof vscode.window.showQuickPick }).showQuickPick = origShowQuickPick;
			fs.rmSync(bspDir, { recursive: true, force: true });
		}
	});
});
