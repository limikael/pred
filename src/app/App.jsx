import { useState } from 'react';
import {
	ActionIcon,
	AppShell,
	Burger,
	Group,
	NavLink,
	ScrollArea,
	Stack,
	Tabs,
	Text,
} from '@mantine/core';
import { IconFile, IconFolder, IconX } from '@tabler/icons-react';

const sourceFiles = [
	{
		label: 'src',
		children: [
			{
				label: 'app',
				children: [
					{ label: 'App.jsx', path: 'src/app/App.jsx' },
					{ label: 'main.jsx', path: 'src/app/main.jsx' },
				],
			},
		],
	},
	{ label: 'index.html', path: 'index.html' },
	{ label: 'package.json', path: 'package.json' },
];

const initialTabs = ['src/app/App.jsx', 'src/app/main.jsx'];

function FileTree({ items, activeFile, onSelect, depth = 0 }) {
	return items.map((item) => {
		if (item.children) {
			return (
				<NavLink
					key={item.label}
					label={item.label}
					leftSection={<IconFolder size={16} stroke={1.7} />}
					defaultOpened
					variant="subtle"
					px="xs"
					radius="sm"
				>
					<FileTree items={item.children} activeFile={activeFile} onSelect={onSelect} depth={depth + 1} />
				</NavLink>
			);
		}

		return (
			<NavLink
				key={item.path}
				label={item.label}
				leftSection={<IconFile size={16} stroke={1.7} />}
				active={activeFile === item.path}
				variant="light"
				px="xs"
				radius="sm"
				onClick={() => onSelect(item.path)}
			/>
		);
	});
}

export default function App() {
	const [sidebarOpened, setSidebarOpened] = useState(false);
	const [tabs, setTabs] = useState(initialTabs);
	const [activeFile, setActiveFile] = useState(initialTabs[0]);

	const openFile = (path) => {
		setTabs((current) => (current.includes(path) ? current : [...current, path]));
		setActiveFile(path);
		setSidebarOpened(false);
	};

	const closeTab = (event, path) => {
		event.stopPropagation();
		const remaining = tabs.filter((tab) => tab !== path);
		setTabs(remaining);
		if (activeFile === path) setActiveFile(remaining.at(-1) ?? '');
	};

	return (
		<AppShell
			header={{ height: 48 }}
			navbar={{ width: 248, breakpoint: 'sm', collapsed: { mobile: !sidebarOpened } }}
			padding={0}
		>
			<AppShell.Header>
				<Group h="100%" px="md" justify="space-between">
					<Group gap="sm">
						<Text fw={700} size="sm">Pred</Text>
						<Text size="xs" c="dimmed">/</Text>
						<Text size="xs" c="dimmed">workspace</Text>
					</Group>
					<Burger
						opened={sidebarOpened}
						onClick={() => setSidebarOpened((value) => !value)}
						size="sm"
						aria-label="Toggle menu"
					/>
				</Group>
			</AppShell.Header>

			<AppShell.Navbar p="xs">
				<AppShell.Section px="xs" py="sm">
					<Text size="xs" fw={600} c="dimmed" tt="uppercase">Explorer</Text>
				</AppShell.Section>
				<AppShell.Section grow component={ScrollArea}>
					<Stack gap={0}>
						<FileTree items={sourceFiles} activeFile={activeFile} onSelect={openFile} />
					</Stack>
				</AppShell.Section>
			</AppShell.Navbar>

			<AppShell.Main>
				<Tabs value={activeFile} onChange={(value) => setActiveFile(value ?? '')} variant="default">
					<Tabs.List px="sm" style={{ minHeight: 40 }}>
						{tabs.map((path) => (
							<Tabs.Tab
								key={path}
								value={path}
								leftSection={<IconFile size={14} stroke={1.7} />}
								rightSection={(
									<ActionIcon
										variant="subtle"
										color="gray"
										size="xs"
										aria-label={`Close ${path}`}
										onClick={(event) => closeTab(event, path)}
									>
										<IconX size={12} />
									</ActionIcon>
								)}
							>
								{path.split('/').at(-1)}
							</Tabs.Tab>
						))}
					</Tabs.List>

					{tabs.map((path) => (
						<Tabs.Panel key={path} value={path}>
							<Stack gap="xs" p="lg">
								<Text size="sm" c="dimmed">{path}</Text>
								<Text size="sm" c="dimmed">Editor workspace</Text>
							</Stack>
						</Tabs.Panel>
					))}
				</Tabs>
			</AppShell.Main>
		</AppShell>
	);
}
