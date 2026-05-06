import React, { useState } from 'react';
import Whiteboard from './components/Whiteboard';

function App() {
  const [roomId, setRoomId] = useState('');
  const [userName, setUserName] = useState('');
  const [isJoined, setIsJoined] = useState(false);

  const generateRoomId = () => {
    return Math.random().toString(36).substring(2, 8).toUpperCase();
  };

  const handleJoinRoom = () => {
    if (roomId && userName) {
      setIsJoined(true);
    }
  };

  const handleCreateRoom = () => {
    const newRoomId = generateRoomId();
    setRoomId(newRoomId);
  };

  if (!isJoined) {
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '100vh', 
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' 
      }}>
        <div style={{ 
          background: 'white', 
          padding: '40px', 
          borderRadius: '20px', 
          boxShadow: '0 20px 60px rgba(0,0,0,0.3)', 
          textAlign: 'center', 
          minWidth: '400px' 
        }}>
          <h1 style={{ marginBottom: '30px', color: '#2c3e50' }}>🎨 Collaborative Whiteboard</h1>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '15px', marginBottom: '20px' }}>
            <input
              type="text"
              placeholder="Your Name"
              value={userName}
              onChange={(e) => setUserName(e.target.value)}
              style={{ padding: '12px', fontSize: '16px', border: '2px solid #e0e0e0', borderRadius: '8px' }}
            />
            <input
              type="text"
              placeholder="Room ID"
              value={roomId}
              onChange={(e) => setRoomId(e.target.value.toUpperCase())}
              style={{ padding: '12px', fontSize: '16px', border: '2px solid #e0e0e0', borderRadius: '8px' }}
            />
            <button 
              onClick={handleJoinRoom} 
              disabled={!roomId || !userName}
              style={{ 
                padding: '12px', 
                fontSize: '16px', 
                background: '#667eea', 
                color: 'white', 
                border: 'none', 
                borderRadius: '8px', 
                cursor: 'pointer',
                opacity: !roomId || !userName ? 0.5 : 1
              }}
            >
              Join Room
            </button>
            <button 
              onClick={handleCreateRoom} 
              style={{ 
                padding: '12px', 
                fontSize: '16px', 
                background: '#48bb78', 
                color: 'white', 
                border: 'none', 
                borderRadius: '8px', 
                cursor: 'pointer' 
              }}
            >
              Create New Room
            </button>
          </div>
          {roomId && (
            <div style={{ marginTop: '20px', padding: '10px', background: '#f7fafc', borderRadius: '8px' }}>
              <p style={{ color: '#4a5568', fontSize: '14px' }}>Share this Room ID: <strong>{roomId}</strong></p>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div>
      <Whiteboard roomId={roomId} userName={userName} />
    </div>
  );
}

export default App;