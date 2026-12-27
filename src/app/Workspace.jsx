import { useEffect, useRef, useState } from 'react';
import { Center, Loader, Stack, Text, Box } from '@mantine/core';
import WorkspaceView from './WorkspaceView.jsx';
import Project from "../project/Project.js";
import { useEventUpdate } from '../utils/react-util.jsx';

function FileEditorPanel({ path }) {
	return (
		<Stack gap="xs" p="lg">
			<Text size="sm" c="dimmed">{path}</Text>
			<Text size="sm" c="dimmed">Editor workspace</Text>
		</Stack>
	);
}

function ShellPanel({ project }) {
	const terminalContainerRef = useRef(null);

	useEffect(() => {
		const terminalContainer = terminalContainerRef.current;
		if (!terminalContainer) return;

		project.sandbox.attach(terminalContainer);
		return () => project.sandbox.detach();
	}, [project]);

	return (
		<Box w="100%" h="100%" p="5" bg="#1a1b26">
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

export default function Workspace() {
	const [project] = useState(() => new Project());
	const [tabs, setTabs] = useState([]);
	const [activeTabId, setActiveTabId] = useState();
	useEventUpdate(project, 'change');

	useEffect(() => {
		project.init();
	}, [project]);

	if (project.readyState !== 'running') {
		return (
			<Center h="100dvh">
				<Loader aria-label="Loading project" />
			</Center>
		);
	}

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

	const activeTab = tabs.find((tab) => tab.id === activeTabId);
	const activeTabContent = activeTab?.type === 'shell'
		? <ShellPanel key={activeTab.id} project={project} />
		: activeTab?.type === 'file'
			? <FileEditorPanel key={activeTab.id} path={activeTab.path} />
			: null;

	return (
		<WorkspaceView
			files={project.getFiles()}
			tabs={tabs}
			activeTabId={activeTabId}
			menuItems={menuItems}
			onOpenFile={openFile}
			onSelectTab={setActiveTabId}
			onCloseTab={closeTab}
			onMenuAction={handleMenuAction}
		>
			{activeTabContent}
		</WorkspaceView>
	);
}
