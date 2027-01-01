import {useEffect, useRef} from 'react';
import {Box} from '@mantine/core';
import {Terminal} from '@lifo-sh/ui';

function ShellPanel({ project }) {
	const terminalContainerRef = useRef(null);

	useEffect(()=>{
		const terminalContainer = terminalContainerRef.current;
		if (!terminalContainer) return;

		const terminal=new Terminal(terminalContainer);
		project.sandbox.attach(terminal);

		return () => {
			project.sandbox.detach();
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

export default class ShellPlugin {
	constructor(workspace) {
		this.workspace=workspace;
	}

	async init() {
		//console.log("init shell, workspace="+this.workspace);
		this.workspace.addMenuItem({
			id: 'open-shell', 
			label: 'Open Shell', 
			icon: 'terminal',
			pinned: true
		});
	}

	async handleMenuAction(actionId) {
		//console.log("menu action in shell: "+actionId);
		if (actionId=="open-shell") {
			this.workspace.openTab({
				id: "shell",
				label: "Shell",
				icon: "terminal",
				Component: ShellPanel
			});
		}
	}
}
