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

const initialTabs = [
	{ id: 'src/app/Workspace.jsx', label: 'Workspace.jsx', type: 'file', icon: 'file', path: 'src/app/Workspace.jsx' },
	{ id: 'src/app/main.jsx', label: 'main.jsx', type: 'file', icon: 'file', path: 'src/app/main.jsx' },
];

export default function Workspace() {
	const [tabs, setTabs] = useState(initialTabs);
	const [activeTabId, setActiveTabId] = useState(initialTabs[0].id);

	const openFile = (file) => {
		const tab = { id: file.path, label: file.label, type: 'file', icon: 'file', path: file.path };
		setTabs((current) => (current.some((item) => item.id === tab.id) ? current : [...current, tab]));
		setActiveTabId(tab.id);
	};

	const openShell = () => {
		const tab = { id: 'shell', label: 'Shell', type: 'shell', icon: 'terminal' };
		setTabs((current) => (current.some((item) => item.id === tab.id) ? current : [...current, tab]));
		setActiveTabId(tab.id);
	};

	const closeTab = (tabId) => {
		const remaining = tabs.filter((tab) => tab.id !== tabId);
		setTabs(remaining);
		if (activeTabId === tabId) setActiveTabId(remaining.at(-1)?.id ?? '');
	};

	const menuItems = [
		{ id: 'open-shell', label: 'Open Shell', icon: 'terminal' },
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
