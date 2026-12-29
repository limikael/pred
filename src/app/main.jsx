import React from 'react';
import ReactDOM from 'react-dom/client';
import {MantineProvider} from '@mantine/core';
import '@mantine/core/styles.css';
import '@xterm/xterm/css/xterm.css';
import Workspace from "./Workspace.jsx";

/*
*/

ReactDOM.createRoot(document.getElementById('root')).render(
	<React.StrictMode>
		<MantineProvider>
			<Workspace/>
		</MantineProvider>
	</React.StrictMode>
);
