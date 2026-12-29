import {useEffect, useRef} from 'react';
import {Box, Group, Button, ActionIcon, TextInput} from '@mantine/core';
import { IconReload } from '@tabler/icons-react';

function PreviewPanel({ project }) {
	return (
		<Box w="100%" h="100%">
			<Group gap="xs" p="xs" bg="var(--mantine-color-default-hover)"
					style={{ borderBottom: "1px solid var(--mantine-color-default-border)" }}>
				<ActionIcon variant="subtle" >
					<IconReload size="xs" />
				</ActionIcon>
				<TextInput size="xs" style={{ flex: 1 }}
					styles={{input: {fontSize: "var(--mantine-font-size-xs)"}}}/>
			</Group>
		</Box>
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
