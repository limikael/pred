import {useEffect, useRef} from 'react';
import {PreviewBrowser} from '@lifo-sh/ui';
import "./preview.css";

function PreviewPanel({project}) {
	let previewContainerRef=useRef();

	useEffect(() => {
		let disposed=false;
		project.startDevServer().then(()=>{
			if (disposed) project.stopDevServer();
		}).catch((error)=>console.error('Could not start preview server',error));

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
			disposed=true;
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

export default class PreviewPlugin {
	constructor(workspace) {
		this.workspace=workspace;
	}

	async init() {
		this.workspace.addMenuItem({
			id:'open-preview',
			label:'Open Preview',
			icon:'preview',
			pinned:true,
		});
	}

	async handleMenuAction(actionId) {
		if (actionId==='open-preview') {
			this.workspace.openTab({
				id:'preview',
				label:'Preview',
				icon:'preview',
				Component:PreviewPanel,
			});
		}
	}
}
