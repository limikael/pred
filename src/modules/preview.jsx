import {useEffect, useRef} from 'react';
import {PreviewBrowser} from '@lifo-sh/ui';
import {useEventUpdate} from "../utils/react-util.jsx";
import "./preview.css";

function PreviewPanel({project}) {
	let previewContainerRef=useRef();
	useEventUpdate(project,"devServerStateChange");

	console.log("dev server state: "+project.devServerState);

	useEffect(() => {
		project.startDevServer();

		const container = previewContainerRef.current;
		const preview=new PreviewBrowser(container,{
			port: 5173,
			boxId: project.boxId
		});

		const handlePopOut = (event) => {
			if (!(event.target instanceof Element) || !event.target.closest('.lf-pv-link')) return;
			event.preventDefault();

			const iframe = container.querySelector('iframe');
			let route = preview.route();
			try {
				const currentUrl = new URL(iframe.contentWindow.location.href);
				if (currentUrl.hostname === 'localhost' && currentUrl.port) {
					const path = currentUrl.pathname.replace(/^\/_sw\/[^/]+\/\d+(?=\/|$)/, '') || '/';
					route = `/_sw/${project.boxId}/${currentUrl.port}${path}${currentUrl.search}${currentUrl.hash}`;
				} else {
					route = currentUrl.href;
				}
			} catch {
				// Use PreviewBrowser's entry route until the frame is same-origin and readable.
			}
			window.open(route, '_blank', 'noopener');
		};
		container.addEventListener('click', handlePopOut);

		return () => {
			project.stopDevServer();
			container.removeEventListener('click', handlePopOut);
			preview.destroy();
		};
	}, [project]);

	return (
		<div ref={previewContainerRef}
				className="preview-container"
				style={{
					width: '100%',
					height: '100%',
					minHeight: 0,
					overflow: 'hidden',
					boxSizing: 'border-box',
				}}/>
	);
}

/*function PreviewPanel({ project }) {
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
}*/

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
