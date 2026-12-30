import { useState } from 'react';
import {
	ActionIcon,
	AppShell,
	Burger,
	Group,
	Menu,
	NavLink,
	ScrollArea,
	Stack,
	Tabs,
	Text,
	Button
} from '@mantine/core';
import {
	IconFile,
	IconFolder,
	IconFolders,
	IconTerminal2,
	IconX,
	IconPlayBug,
	IconFileZip
} from '@tabler/icons-react';

const icons = {
	file: IconFile,
	folder: IconFolder,
	folders: IconFolders,
	terminal: IconTerminal2,
	preview: IconPlayBug,
	zip: IconFileZip
};

function IconByName({ name, size = 16, stroke = 1.7 }) {
	const Icon = icons[name];
	return Icon ? <Icon size={size} stroke={stroke} /> : null;
}

function FileTree({ items, activeTabId, onSelect, openFolders, onToggleFolder }) {
	return items.map((item) => {
		if (item.children) {
			const opened = openFolders[item.id] ?? false;
			return (
				<NavLink
					key={item.id}
					label={item.label}
					leftSection={<IconFolder size={16} stroke={1.7} />}
					opened={opened}
					onChange={(nextOpened) => onToggleFolder(item.id, nextOpened)}
					variant="subtle"
					px="xs"
					radius="sm"
				>
					<FileTree
						items={item.children}
						activeTabId={activeTabId}
						onSelect={onSelect}
						openFolders={openFolders}
						onToggleFolder={onToggleFolder}
					/>
				</NavLink>
			);
		}

		return (
			<NavLink
				key={item.path}
				label={item.label}
				leftSection={<IconFile size={16} stroke={1.7} />}
				active={activeTabId === item.path}
				variant="light"
				px="xs"
				radius="sm"
				onClick={() => onSelect(item)}
			/>
		);
	});
}

export default function WorkspaceView({
	files,
	tabs,
	activeTabId,
	menuItems,
	onOpenFile,
	onSelectTab,
	onCloseTab,
	onMenuAction,
	children,
}) {
	const [sidebarOpened, setSidebarOpened] = useState(false);
	const [toolsMenuOpened, setToolsMenuOpened] = useState(false);
	const [openFolders, setOpenFolders] = useState({});

	const selectFile = (file) => {
		onOpenFile(file);
		setSidebarOpened(false);
	};

	const toggleFolder = (id, opened) => {
		setOpenFolders((current) => ({ ...current, [id]: opened }));
	};

	const closeTab = (event, path) => {
		event.stopPropagation();
		onCloseTab(path);
	};

	return (
		<AppShell header={{ height: 48 }}
				navbar={{ width: 248, breakpoint: 'sm', collapsed: { mobile: !sidebarOpened } }}
				padding={0}>
			<AppShell.Header>
				<Group h="100%" px="md" justify="space-between">
					<Group gap="sm">
						<ActionIcon
							variant="subtle"
							color="gray"
							hiddenFrom="sm"
							aria-label="Open file explorer"
							onClick={() => setSidebarOpened((value) => !value)}
						>
							<IconFolders size={18} />
						</ActionIcon>
						<Text fw={700} size="sm">Pred</Text>
						<Text size="xs" c="dimmed">/</Text>
						<Text size="xs" c="dimmed">workspace</Text>
					</Group>

					<Group gap="sm">
						{menuItems.filter(item=>item.pinned).map((item)=>(
							<ActionIcon size="md" variant="outline" key={item.id}
									onClick={()=>onMenuAction(item.id)}>
								<IconByName name={item.icon}/>
							</ActionIcon>
						))}
						<Menu opened={toolsMenuOpened} onChange={setToolsMenuOpened} position="bottom-end" shadow="md" width={190}>
							<Menu.Target>
								<Burger opened={toolsMenuOpened} size="sm" aria-label="Open tools menu" />
							</Menu.Target>
							<Menu.Dropdown>
								{menuItems.map((item) => (
									<Menu.Item key={item.id}
											leftSection={<IconByName name={item.icon} />}
											onClick={() => onMenuAction(item.id)}>
										{item.label}
									</Menu.Item>
								))}
							</Menu.Dropdown>
						</Menu>
					</Group>
				</Group>
			</AppShell.Header>

			<AppShell.Navbar p="xs">
				<AppShell.Section px="xs" py="sm">
					<Text size="xs" fw={600} c="dimmed" tt="uppercase">Explorer</Text>
				</AppShell.Section>
				<AppShell.Section grow component={ScrollArea}>
					<Stack gap={0}>
						<FileTree
							items={files}
							activeTabId={activeTabId}
							onSelect={selectFile}
							openFolders={openFolders}
							onToggleFolder={toggleFolder}
						/>
					</Stack>
				</AppShell.Section>
			</AppShell.Navbar>

			<AppShell.Main
					style={{
						height: '100dvh',
						display: 'flex',
						flexDirection: 'column',
						minHeight: 0,
						overflow: 'hidden',
					}}>
				<Tabs value={activeTabId}
						onChange={(value) => onSelectTab(value ?? '')}
						variant="default"
						keepMounted
						keepMountedMode="display-none"
						style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
					<Tabs.List px="sm" style={{ minHeight: 40 }}>
					{tabs.map((tab) => (
							<Tabs.Tab key={tab.id} component="div" value={tab.id}
									leftSection={<IconByName name={tab.icon} size={14} />}
									rightSection={(
										<ActionIcon
												variant="subtle"
												color="gray"
												size="xs"
												aria-label={`Close ${tab.label}`}
												onClick={(event) => closeTab(event, tab.id)}>
											<IconX size={12} />
										</ActionIcon>
									)}>
								{tab.label}
							</Tabs.Tab>
						))}
					</Tabs.List>

					{tabs.map((tab) => (
						<Tabs.Panel	key={tab.id} value={tab.id}
								style={{
									display: 'flex',
									flexDirection: 'column',
									flex: 1,
									minHeight: 0,
									overflow: 'hidden',
								}}>
							{tab.content}
						</Tabs.Panel>
					))}
				</Tabs>
			</AppShell.Main>
		</AppShell>
	);
}
