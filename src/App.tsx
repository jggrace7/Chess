import React from 'react';
import ChessGame from './components/ChessGame';

function App() {
    return (
        <div className="app-container" style={{ padding: '20px', minHeight: '100vh', backgroundColor: '#2b2b2b', color: 'white' }}>
            <h1 style={{ textAlign: 'center', marginBottom: '30px' }}>Chess Expert Companion</h1>
            <ChessGame />
        </div>
    );
}

export default App;
