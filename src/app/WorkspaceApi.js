export default class WorkspaceApi {
	constructor({project, setTabs, setActiveTabId}) {
		this.project=project;
		this.setTabs=setTabs;
		this.setActiveTabId=setActiveTabId;
	}

	openTab(tab) {
		//const tab = { id: 'shell', label: 'Shell', type: 'shell', icon: 'terminal' };
		this.setTabs((current) => (current.some((item) => item.id === tab.id) ? current : [...current, tab]));
		this.setActiveTabId(tab.id);
	}

}