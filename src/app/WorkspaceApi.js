export default class WorkspaceApi {
	constructor(initialState={}) {
		this.setState(initialState)
	}

	setState(state) {
		for (let k in state)
			this[k]=state[k];
	}

	openTab(tab) {
		//const tab = { id: 'shell', label: 'Shell', type: 'shell', icon: 'terminal' };
		this.setTabs((current) => (current.some((item) => item.id === tab.id) ? current : [...current, tab]));
		this.setActiveTabId(tab.id);
	}

	addMenuItem(item) {
		this.menuItems=[...this.menuItems,item];
		this.setMenuItems(this.menuItems);
	}
}