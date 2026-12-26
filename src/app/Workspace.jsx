import { useState } from 'react';
import WorkspaceView from './WorkspaceView.jsx';

const files = [
	{
		id: 'src',
		label: 'src',
		children: [
			{
				id: 'src/app',
				label: 'app',
				children: [
					{ label: 'Workspace.jsx', path: 'src/app/Workspace.jsx' },
					{ label: 'WorkspaceView.jsx', path: 'src/app/WorkspaceView.jsx' },
					{ label: 'main.jsx', path: 'src/app/main.jsx' },
				],
			},
		],
	},
	{ label: 'index.html', path: 'index.html' },
	{ label: 'package.json', path: 'package.json' },
];

const initialTabs = ['src/app/Workspace.jsx', 'src/app/main.jsx'];

export default function Workspace() {
	const [tabs, setTabs] = useState(initialTabs);
	const [activeTabId, setActiveTabId] = useState(initialTabs[0]);

	const openFile = (path) => {
		setTabs((current) => (current.includes(path) ? current : [...current, path]));
		setActiveTabId(path);
	};

	const openShell = () => {
		setTabs((current) => (current.includes('shell') ? current : [...current, 'shell']));
		setActiveTabId('shell');
	};

	const closeTab = (path) => {
		const remaining = tabs.filter((tab) => tab !== path);
		setTabs(remaining);
		if (activeTabId === path) setActiveTabId(remaining.at(-1) ?? '');
	};

	const menuItems = [
		{ id: 'open-shell', label: 'Open Shell' },
	];

	const handleMenuAction = (actionId) => {
		if (actionId === 'open-shell') openShell();
	};

	return (
		<WorkspaceView
			files={files}
			tabs={tabs}
			activeTabId={activeTabId}
			menuItems={menuItems}
			onOpenFile={openFile}
			onSelectTab={setActiveTabId}
			onCloseTab={closeTab}
			onMenuAction={handleMenuAction}
		/>
	);
}
