import { useEffect, useRef, useState } from 'react';
import { Center, Loader, Stack, Text } from '@mantine/core';
import WorkspaceView from './WorkspaceView.jsx';
import Project from "../project/Project.js";
import { useEventUpdate } from '../utils/react-util.jsx';
import WorkspaceApi from "./WorkspaceApi.js";

function FileEditorPanel({ path }) {
	return (
		<Stack gap="xs" p="lg">
			<Text size="sm" c="dimmed">{path}</Text>
			<Text size="sm" c="dimmed">Editor workspace</Text>
		</Stack>
	);
}

export default function Workspace() {
	const [project] = useState(() => new Project());
	const [tabs, setTabs] = useState([]);
	const [activeTabId, setActiveTabId] = useState();
	const [files, setFiles] = useState(null);
	const [fileTreeError, setFileTreeError] = useState(null);
	useEventUpdate(project, 'change');
	useEffect(() => {
		project.init();
	}, [project]);

	useEffect(() => {
		if (project.readyState !== 'running') return;

		let disposed = false;
		let requestId = 0;
		const refreshFileTree = async () => {
			const currentRequestId = ++requestId;
			try {
				const nextFiles = await project.listFiles();
				if (disposed || currentRequestId !== requestId) return;
				setFiles(nextFiles);
				setFileTreeError(null);
			} catch (error) {
				if (!disposed && currentRequestId === requestId) setFileTreeError(error);
			}
		};

		project.addEventListener('file-tree-changed', refreshFileTree);
		refreshFileTree();

		return () => {
			disposed = true;
			project.removeEventListener('file-tree-changed', refreshFileTree);
		};
	}, [project, project.readyState]);

	if (project.readyState !== 'running' || files === null) {
		return (
			<Center h="100dvh">
				{fileTreeError
					? <Text c="red">Could not load the project file tree: {String(fileTreeError)}</Text>
					: <Loader aria-label="Loading project" />}
			</Center>
		);
	}

	let workspaceApi=new WorkspaceApi({project,setTabs,setActiveTabId});

	const openFile=(file) => {
		workspaceApi.openTab({
			id: file.path, 
			label: file.label, 
			type: 'file', 
			icon: 'file', 
			path: file.path 
		});
	};

	const closeTab = (tabId) => {
		const remaining = tabs.filter((tab) => tab.id !== tabId);
		setTabs(remaining);
		if (activeTabId === tabId) setActiveTabId(remaining.at(-1)?.id ?? '');
	};

	let menuItems=[];
	project.chain.populateMenuItems(workspaceApi, menuItems);

	const tabViews=tabs.map((tab)=>{
		let result={Component: FileEditorPanel};
		project.chain.getTabComponent(workspaceApi,tab,result);

		return ({
			content: <result.Component project={project} {...tab}/>,
			...tab
		});
	});

	const handleMenuAction = (actionId) => {
		//console.log("menu action: "+actionId);
		project.chain.handleMenuAction(workspaceApi,actionId);
	};

	return (
		<WorkspaceView
			files={files}
			tabs={tabViews}
			activeTabId={activeTabId}
			menuItems={menuItems}
			onOpenFile={openFile}
			onSelectTab={setActiveTabId}
			onCloseTab={closeTab}
			onMenuAction={handleMenuAction}
		/>
	);
}
