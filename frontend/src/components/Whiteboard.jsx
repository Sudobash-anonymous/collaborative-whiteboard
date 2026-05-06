import React, { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';

const Whiteboard = ({ roomId, userName }) => {
  const canvasRef = useRef(null);
  const fabricCanvasRef = useRef(null);
  const socketRef = useRef(null);
  const [users, setUsers] = useState([]);
  const [currentTool, setCurrentTool] = useState('pen');
  const [penColor, setPenColor] = useState('#000000');
  const [penWidth, setPenWidth] = useState(2);
  const [isDrawing, setIsDrawing] = useState(false);
  const [fabricLoaded, setFabricLoaded] = useState(false);

  // Load Fabric.js CDN
  useEffect(() => {
    if (window.fabric) {
      setFabricLoaded(true);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/fabric.js/5.3.0/fabric.min.js';
    script.async = true;
    script.onload = () => {
      console.log('Fabric.js loaded successfully');
      setFabricLoaded(true);
    };
    script.onerror = () => {
      console.error('Failed to load Fabric.js');
    };
    document.body.appendChild(script);

    return () => {
      if (script.parentNode) {
        script.parentNode.removeChild(script);
      }
    };
  }, []);

  // Initialize socket connection
  useEffect(() => {
    socketRef.current = io('http://localhost:5002', {
      transports: ['websocket', 'polling'],
      withCredentials: true
    });
    
    socketRef.current.emit('join-room', roomId, userName);
    
    socketRef.current.on('room-data', (data) => {
      if (fabricLoaded) {
        loadCanvasData(data.objects);
      }
      setUsers(data.users);
    });
    
    socketRef.current.on('user-joined', (user) => {
      setUsers(prev => [...prev, user]);
    });
    
    socketRef.current.on('user-left', (userId) => {
      setUsers(prev => prev.filter(u => u.id !== userId));
    });
    
    socketRef.current.on('object-modified', (objects) => {
      if (fabricLoaded) {
        loadCanvasData(objects);
      }
    });
    
    socketRef.current.on('object-added', (object) => {
      if (fabricLoaded) {
        addObjectToCanvas(object);
      }
    });
    
    socketRef.current.on('object-removed', (objectId) => {
      if (fabricLoaded) {
        removeObjectFromCanvas(objectId);
      }
    });
    
    socketRef.current.on('clear-canvas', () => {
      if (fabricLoaded) {
        clearCanvasLocal();
      }
    });
    
    return () => {
      socketRef.current?.disconnect();
    };
  }, [roomId, userName, fabricLoaded]);

  // Initialize canvas after fabric is loaded
  useEffect(() => {
    if (!fabricLoaded || !canvasRef.current || fabricCanvasRef.current) return;

    try {
      const canvas = new window.fabric.Canvas(canvasRef.current, {
        isDrawingMode: currentTool === 'pen',
        width: window.innerWidth - 250,
        height: window.innerHeight - 100,
        backgroundColor: '#ffffff',
      });
      
      fabricCanvasRef.current = canvas;
      
      // Set up drawing brush
      canvas.freeDrawingBrush = new window.fabric.PencilBrush(canvas);
      canvas.freeDrawingBrush.color = penColor;
      canvas.freeDrawingBrush.width = penWidth;
      
      // Canvas event listeners
      canvas.on('object:added', (e) => {
        if (e.target && !isDrawing) {
          const object = e.target.toObject();
          object.id = object.id || generateId();
          socketRef.current?.emit('object-added', roomId, object);
        }
      });
      
      canvas.on('object:modified', (e) => {
        if (e.target) {
          const objects = canvas.getObjects().map(obj => obj.toObject());
          socketRef.current?.emit('object-modified', roomId, objects);
        }
      });
      
      canvas.on('object:removed', (e) => {
        if (e.target) {
          socketRef.current?.emit('object-removed', roomId, e.target.id);
        }
      });
      
      canvas.on('mouse:down', () => setIsDrawing(true));
      canvas.on('mouse:up', () => setIsDrawing(false));
      
      console.log('Canvas initialized successfully');
    } catch (error) {
      console.error('Error initializing canvas:', error);
    }
  }, [fabricLoaded, currentTool, penColor, penWidth, roomId, isDrawing]);

  // Update brush properties
  useEffect(() => {
    if (fabricCanvasRef.current && window.fabric) {
      fabricCanvasRef.current.freeDrawingBrush.color = penColor;
      fabricCanvasRef.current.freeDrawingBrush.width = penWidth;
      fabricCanvasRef.current.isDrawingMode = currentTool === 'pen';
      fabricCanvasRef.current.selection = currentTool !== 'pen';
    }
  }, [penColor, penWidth, currentTool]);

  const generateId = () => Date.now().toString() + Math.random().toString();

  const loadCanvasData = (objects) => {
    if (!fabricCanvasRef.current || !window.fabric) return;
    
    fabricCanvasRef.current.clear();
    fabricCanvasRef.current.backgroundColor = '#ffffff';
    
    if (objects && objects.length > 0) {
      objects.forEach(obj => {
        window.fabric.util.enlivenObjects([obj], (enlivenedObjects) => {
          enlivenedObjects.forEach(enlivenedObj => {
            fabricCanvasRef.current?.add(enlivenedObj);
          });
          fabricCanvasRef.current?.renderAll();
        });
      });
    }
  };

  const addObjectToCanvas = (object) => {
    if (!fabricCanvasRef.current || !window.fabric) return;
    
    window.fabric.util.enlivenObjects([object], (enlivenedObjects) => {
      enlivenedObjects.forEach(obj => {
        fabricCanvasRef.current?.add(obj);
      });
      fabricCanvasRef.current?.renderAll();
    });
  };

  const removeObjectFromCanvas = (objectId) => {
    if (!fabricCanvasRef.current) return;
    
    const objects = fabricCanvasRef.current.getObjects();
    const objectToRemove = objects.find(obj => obj.id === objectId);
    if (objectToRemove) {
      fabricCanvasRef.current.remove(objectToRemove);
      fabricCanvasRef.current.renderAll();
    }
  };

  const addShape = (type) => {
    if (!fabricCanvasRef.current || !window.fabric) return;
    
    const center = fabricCanvasRef.current.getCenter();
    let shape;
    
    switch(type) {
      case 'rectangle':
        shape = new window.fabric.Rect({
          left: center.left - 50,
          top: center.top - 50,
          width: 100,
          height: 100,
          fill: penColor,
          stroke: '#000000',
          strokeWidth: 2,
          id: generateId()
        });
        break;
      case 'circle':
        shape = new window.fabric.Circle({
          left: center.left - 50,
          top: center.top - 50,
          radius: 50,
          fill: penColor,
          stroke: '#000000',
          strokeWidth: 2,
          id: generateId()
        });
        break;
      case 'triangle':
        shape = new window.fabric.Triangle({
          left: center.left - 50,
          top: center.top - 50,
          width: 100,
          height: 100,
          fill: penColor,
          stroke: '#000000',
          strokeWidth: 2,
          id: generateId()
        });
        break;
      case 'line':
        shape = new window.fabric.Line([center.left - 50, center.top, center.left + 50, center.top], {
          stroke: penColor,
          strokeWidth: penWidth,
          id: generateId()
        });
        break;
      default:
        return;
    }
    
    fabricCanvasRef.current.add(shape);
    fabricCanvasRef.current.renderAll();
  };

  const addText = () => {
    if (!fabricCanvasRef.current || !window.fabric) return;
    
    const text = new window.fabric.IText('Double click to edit', {
      left: 100,
      top: 100,
      fontSize: 20,
      fill: penColor,
      id: generateId()
    });
    
    fabricCanvasRef.current.add(text);
    fabricCanvasRef.current.renderAll();
  };

  const clearCanvas = () => {
    if (!fabricCanvasRef.current) return;
    
    fabricCanvasRef.current.clear();
    fabricCanvasRef.current.backgroundColor = '#ffffff';
    fabricCanvasRef.current.renderAll();
    socketRef.current?.emit('clear-canvas', roomId);
  };

  const exportCanvas = () => {
    if (!fabricCanvasRef.current) return;
    
    const dataURL = fabricCanvasRef.current.toDataURL({
      format: 'png',
      quality: 1
    });
    const link = document.createElement('a');
    link.download = 'whiteboard.png';
    link.href = dataURL;
    link.click();
  };

  const clearCanvasLocal = () => {
    if (!fabricCanvasRef.current) return;
    
    fabricCanvasRef.current.clear();
    fabricCanvasRef.current.backgroundColor = '#ffffff';
    fabricCanvasRef.current.renderAll();
  };

  const changeTool = (tool) => {
    setCurrentTool(tool);
    if (fabricCanvasRef.current) {
      fabricCanvasRef.current.isDrawingMode = tool === 'pen';
      fabricCanvasRef.current.selection = tool !== 'pen';
    }
  };

  if (!fabricLoaded) {
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '100vh',
        fontSize: '20px',
        color: '#2c3e50'
      }}>
        Loading whiteboard... 📦
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden' }}>
      <div style={{ 
        display: 'flex', 
        alignItems: 'center', 
        gap: '20px', 
        padding: '10px 20px', 
        background: '#2c3e50', 
        color: 'white',
        boxShadow: '0 2px 5px rgba(0,0,0,0.1)',
        flexWrap: 'wrap'
      }}>
        <div style={{ display: 'flex', gap: '5px', padding: '0 10px', borderRight: '1px solid #34495e' }}>
          <button 
            style={{ 
              padding: '8px 12px', 
              background: currentTool === 'pen' ? '#3498db' : '#34495e',
              border: 'none', 
              color: 'white', 
              cursor: 'pointer', 
              borderRadius: '4px',
              fontSize: '16px'
            }}
            onClick={() => changeTool('pen')}
            title="Pen"
          >
            ✏️
          </button>
          <button 
            style={{ 
              padding: '8px 12px', 
              background: currentTool === 'select' ? '#3498db' : '#34495e',
              border: 'none', 
              color: 'white', 
              cursor: 'pointer', 
              borderRadius: '4px',
              fontSize: '16px'
            }}
            onClick={() => changeTool('select')}
            title="Select"
          >
            🖱️
          </button>
        </div>
        
        <div style={{ display: 'flex', gap: '5px', padding: '0 10px', borderRight: '1px solid #34495e' }}>
          <button onClick={() => addShape('rectangle')} style={{ padding: '8px 12px', background: '#34495e', border: 'none', color: 'white', cursor: 'pointer', borderRadius: '4px' }} title="Rectangle">⬛</button>
          <button onClick={() => addShape('circle')} style={{ padding: '8px 12px', background: '#34495e', border: 'none', color: 'white', cursor: 'pointer', borderRadius: '4px' }} title="Circle">⚪</button>
          <button onClick={() => addShape('triangle')} style={{ padding: '8px 12px', background: '#34495e', border: 'none', color: 'white', cursor: 'pointer', borderRadius: '4px' }} title="Triangle">🔺</button>
          <button onClick={() => addShape('line')} style={{ padding: '8px 12px', background: '#34495e', border: 'none', color: 'white', cursor: 'pointer', borderRadius: '4px' }} title="Line">➖</button>
          <button onClick={addText} style={{ padding: '8px 12px', background: '#34495e', border: 'none', color: 'white', cursor: 'pointer', borderRadius: '4px' }} title="Text">📝</button>
        </div>
        
        <div style={{ display: 'flex', gap: '10px', padding: '0 10px', borderRight: '1px solid #34495e', alignItems: 'center' }}>
          <input
            type="color"
            value={penColor}
            onChange={(e) => setPenColor(e.target.value)}
            style={{ width: '40px', height: '35px', border: '2px solid #34495e', borderRadius: '4px', cursor: 'pointer' }}
            title="Color"
          />
          <input
            type="range"
            min="1"
            max="20"
            value={penWidth}
            onChange={(e) => setPenWidth(parseInt(e.target.value))}
            style={{ width: '100px', cursor: 'pointer' }}
            title="Brush Size"
          />
          <span style={{ color: 'white' }}>{penWidth}px</span>
        </div>
        
        <div style={{ display: 'flex', gap: '5px', padding: '0 10px' }}>
          <button onClick={clearCanvas} style={{ padding: '8px 12px', background: '#34495e', border: 'none', color: 'white', cursor: 'pointer', borderRadius: '4px' }} title="Clear">🗑️</button>
          <button onClick={exportCanvas} style={{ padding: '8px 12px', background: '#34495e', border: 'none', color: 'white', cursor: 'pointer', borderRadius: '4px' }} title="Export">💾</button>
        </div>
        
        <div style={{ marginLeft: 'auto', fontSize: '14px', background: '#34495e', padding: '5px 10px', borderRadius: '4px' }}>
          Room: <strong>{roomId}</strong> | User: <strong>{userName}</strong>
        </div>
      </div>
      
      <div style={{ flex: 1, background: '#ecf0f1', overflow: 'auto', position: 'relative' }}>
        <canvas ref={canvasRef} style={{ display: 'block', margin: '0 auto', boxShadow: '0 2px 10px rgba(0,0,0,0.1)', cursor: 'crosshair' }} />
      </div>
      
      <div style={{ 
        position: 'fixed', 
        right: '20px', 
        top: '80px', 
        width: '200px', 
        background: 'white', 
        borderRadius: '8px', 
        boxShadow: '0 2px 10px rgba(0,0,0,0.1)', 
        padding: '15px',
        zIndex: 1000
      }}>
        <h4 style={{ margin: '0 0 10px 0', color: '#2c3e50' }}>Online Users ({users.length})</h4>
        <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
          {users.map(user => (
            <div key={user.id} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '8px', borderBottom: '1px solid #ecf0f1' }}>
              <div style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: user.color }}></div>
              <span>{user.name}</span>
              {user.id === socketRef.current?.id && <span style={{ marginLeft: 'auto', fontSize: '11px', background: '#3498db', color: 'white', padding: '2px 6px', borderRadius: '10px' }}>(You)</span>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Whiteboard;