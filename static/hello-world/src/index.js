import React from 'react';
import ReactDOM from 'react-dom';
import App from './App';
import '@atlaskit/css-reset';

// This browser entry point mounts the dashboard UI. Forge backend resolvers
// belong in the root src directory and are loaded separately by manifest.yml.
ReactDOM.render(<App />, document.getElementById('root'));
