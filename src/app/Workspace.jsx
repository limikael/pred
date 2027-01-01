import { useEffect, useRef, useState } from 'react';
import { Center, Loader, Stack, Text, Textarea } from '@mantine/core';
import WorkspaceView from './WorkspaceView.jsx';
import Project from "../project/Project.js";
import { useEventUpdate } from '../utils/react-util.jsx';
import WorkspaceApi from "./WorkspaceApi.js";
import ShellPlugin from "../modules/ShellPlugin.jsx";

function FileEditor({ value, onChange }) {
	return (
		<Textarea
			aria-label="File contents"
			spellCheck={false}
			p="xs"
			autosize={false}
			resize="none"
			value={value}
			onChange={(event) => onChange(event.currentTarget.value)}
			bg="dark.8"
			c="gray.0"
			styles={{
				root: { height: '100%' },
				wrapper: { height: '100%' },
				input: {
					height: '100%',
					minHeight: 0,
					padding: 0,
					border: 0,
					fontFamily: 'monospace',
					background: 'transparent',
					color: 'inherit',
				},
			}}
		/>
	);
}

function FileEditorWrapper({ project, path, Component }) {
	const [value, setValue] = useState(null);
	const [loadError, setLoadError] = useState(null);
	const [saveError, setSaveError] = useState(null);
	const writeQueueRef = useRef(Promise.resolve());
	const writeVersionRef = useRef(0);
	const rootPath = project.rootPath.endsWith('/')
		? project.rootPath.slice(0, -1)
		: project.rootPath;
	const absolutePath = path.startsWith('/') ? path : `${rootPath}/${path}`;

	useEffect(() => {
		let active = true;
		setValue(null);
		setLoadError(null);

		project.sandbox.fs.readFile(absolutePath)
			.then((contents) => {
				if (active) setValue(contents);
			})
			.catch((error) => {
				if (active) setLoadError(error);
			});

		return () => {
			active = false;
		};
	}, [project, absolutePath]);

	const handleChange = (nextValue) => {
		const writeVersion = ++writeVersionRef.current;
		setValue(nextValue);
		setSaveError(null);
		writeQueueRef.current = writeQueueRef.current
			.catch(() => {})
			.then(() => project.sandbox.fs.writeFile(absolutePath, nextValue))
			.catch((error) => {
				if (writeVersion === writeVersionRef.current) setSaveError(error);
			});
	};

	if (loadError) {
		return (
			<Center h="100%">
				<Text c="red">Could not load {path}: {String(loadError)}</Text>
			</Center>
		);
	}

	if (value === null) {
		return <Center h="100%"><Loader aria-label={`Loading ${path}`} /></Center>;
	}

	return (
		<Stack gap={0} h="100%" style={{ minHeight: 0 }}>
			<div style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
				<Component value={value} onChange={handleChange} />
			</div>
			{saveError && <Text size="xs" c="red" px="sm" py={4}>Could not save file: {String(saveError)}</Text>}
		</Stack>
	);
}

export default function Workspace() {
	const [project] = useState(() => new Project(window.location.pathname,{
		plugins: [ShellPlugin]
	}));
	const [tabs, setTabs]=useState([]);
	const [activeTabId, setActiveTabId]=useState();
	const [menuItems, setMenuItems]=useState([]);
	const [files, setFiles] = useState(null);
	const [fileTreeError, setFileTreeError] = useState(null);
	useEventUpdate(project, 'readyStateChange');
	let [workspaceApi]=useState(()=>new WorkspaceApi({project}));
	project.chain.setHost(workspaceApi);
	workspaceApi.setState({setTabs,setActiveTabId,menuItems,setMenuItems});

	useEffect(() => {
		if (project.readyState !== 'ready') return;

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

	if (project.readyState === 'error') {
		return (
			<Center h="100dvh">
				<Text c="red">Could not open project: {String(project.error)}</Text>
			</Center>
		);
	}

	if (project.readyState !== 'ready' || files === null) {
		return (
			<Center h="100dvh">
				{fileTreeError
					? <Text c="red">Could not load the project file tree: {String(fileTreeError)}</Text>
					: <Loader aria-label="Loading project" />}
			</Center>
		);
	}

	if (!workspaceApi.initialized) {
		workspaceApi.initialized=true;
		console.log("initializing workspace view...");
		project.chain.init();
	}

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

	const tabViews=tabs.map((tab)=>{
		let Component=tab.Component;
		if (!Component)
			Component=FileEditor;

		const content = tab.type === 'file'
			? <FileEditorWrapper key={tab.id} project={project} path={tab.path} Component={Component} />
			: <Component key={tab.id} project={project} {...tab} />;

		return ({
			content,
			...tab
		});
	});

	const handleMenuAction = (actionId) => {
		project.chain.handleMenuAction(actionId);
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
