import {useEffect, useRef, useState} from 'react';
import {Box, Group, Button, ActionIcon, TextInput, Stack} from '@mantine/core';
import {IconReload} from '@tabler/icons-react';

function PreviewPanel({ project }) {
	let iframeRef=useRef();
	let [address, setAddress]=useState(()=>"http://localhost:5173/_sw/"+project.boxId+"/5173");

	function handleIframeOnLoad() {
		console.log("iframe loaded: "+iframeRef.current.src);
		console.log(iframeRef.current.contentWindow.location.href);;
	}

	function handleReloadClick() {
		iframeRef.current.contentWindow.location.reload();
	}

	return (
		<Stack w="100%" h="100%" gap="0">
			<Group gap="xs" p="xs" bg="var(--mantine-color-default-hover)"
					style={{ borderBottom: "1px solid var(--mantine-color-default-border)" }}>
				<ActionIcon variant="subtle" size="xs">
					<IconReload onClick={handleReloadClick}/>
				</ActionIcon>
				<TextInput size="xs" style={{flex: 1}}
					styles={{input: {fontSize: "var(--mantine-font-size-xs)"}}}
					value={address}
					onChange={ev=>setAddress(ev.target.value)}/>
			</Group>
			<Box w="100%" flex="1">
				<iframe style={{width: "100%", height: "100%", border: "none"}} ref={iframeRef}
					src={address} onLoad={handleIframeOnLoad}/>
			</Box>
		</Stack>
	);
}

export function getTabComponent(workspace, tab, result) {
	//console.log("get tab comp...", tab);

	if (tab.id=="preview" && tab.type!="file") {
		//console.log("yes..");
		result.Component=PreviewPanel;
	}
}

export function populateMenuItems(workspace, items) {
	items.push({
		id: 'open-preview', 
		label: 'Open Preview', 
		icon: 'preview',
		pinned: true
	});
}

export function handleMenuAction(workspace, actionId) {
	if (actionId=="open-preview") {
		workspace.openTab({
			id: "preview",
			label: "Preview",
			icon: "preview",
		});
	}
}
