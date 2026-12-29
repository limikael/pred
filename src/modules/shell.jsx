import {useEffect, useRef} from 'react';
import {Box} from '@mantine/core';
import {Terminal} from '@lifo-sh/ui';

function ShellPanel({ project }) {
	const terminalContainerRef = useRef(null);

	useEffect(() => {
		const terminalContainer = terminalContainerRef.current;
		if (!terminalContainer) return;

		const terminal = new Terminal(terminalContainer);

		//project.sandbox.attach(terminal);

		let active = true;
		let shellHandle = null;
		project.sandbox.openShell(terminal).then((handle) => {
			if (active) shellHandle = handle;
			else handle.close();
		}).catch((error) => {
			console.error('Could not open project shell', error);
		});
		return () => {
			active = false;
			shellHandle?.close();
			terminal.dispose();
		};
	}, [project]);

	return (
		<Box w="100%" h="100%" p="xs" bg="#1a1b26">
			<div ref={terminalContainerRef}
					style={{
						width: '100%',
						height: '100%',
						minHeight: 0,
						overflow: 'hidden',
						boxSizing: 'border-box',
					}}/>
		</Box>
	);
}

export function getTabComponent(workspace, tab, result) {
	//console.log("get tab comp...", tab);

	if (tab.id=="shell" && tab.type!="file") {
		//console.log("yes..");
		result.Component=ShellPanel;
	}
}

export function populateMenuItems(workspace, items) {
	items.push({
		id: 'open-shell', 
		label: 'Open Shell', 
		icon: 'terminal',
		pinned: true
	});
}

export function handleMenuAction(workspace, actionId) {
	if (actionId=="open-shell") {
		workspace.openTab({
			id: "shell",
			label: "Shell",
			icon: "terminal",
		});
	}
}
