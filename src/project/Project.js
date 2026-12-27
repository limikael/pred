import { Sandbox } from '@lifo-sh/core';
import {ResolvablePromise} from "../utils/js-util.js";

export default class Project extends EventTarget {
	constructor() {
		super();
		this.readyState = 'none';
		this.initPromise = null;
	}

	async init() {
		if (this.initPromise)
			return await this.initPromise;

		this.initPromise=new ResolvablePromise();
		this.sandbox=await Sandbox.create();

		this.initPromise.resolve();
		this.readyState = 'running';
		this.dispatchEvent(new Event('change'));
	}

	getFiles() {
		return ([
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
		]);
	}
}
