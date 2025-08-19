import { useState, useRef, useEffect, useCallback } from 'react'
import './App.css'

function App() {
  return (
    <div className="App">
      <h1>Scribble - Canvas Drawing Overlay</h1>
      <ScribbleCanvas />
    </div>
  )
}

function ScribbleCanvas() {
  const canvasRef = useRef(null)
  const imageRef = useRef(null)
  const [strokes, setStrokes] = useState([])
  const [currentStroke, setCurrentStroke] = useState(null)
  const [isDrawing, setIsDrawing] = useState(false)
  const [scribbleMode, setScribbleMode] = useState(true)

  const [imageSize, setImageSize] = useState({ width: 0, height: 0 })
  const [selectedImage, setSelectedImage] = useState(null)
  const [displaySize, setDisplaySize] = useState({ width: 0, height: 0 })
  const [scale, setScale] = useState(1)

  // Fixed container dimensions
  const CONTAINER_WIDTH = 800
  const CONTAINER_HEIGHT = 600

  // Handle image selection
  const handleImageSelect = (event) => {
    const file = event.target.files[0]
    if (file) {
      const reader = new FileReader()
      reader.onload = (e) => {
        setSelectedImage(e.target.result)
        setStrokes([])
      }
      reader.readAsDataURL(file)
    }
  }

  // Handle image load to get dimensions and calculate scaling
  const handleImageLoad = useCallback((event) => {
    const { naturalWidth, naturalHeight } = event.target
    setImageSize({ width: naturalWidth, height: naturalHeight })
    
    // Calculate scale to fit image within container
    const scaleX = CONTAINER_WIDTH / naturalWidth
    const scaleY = CONTAINER_HEIGHT / naturalHeight
    const newScale = Math.min(scaleX, scaleY, 1) // Don't scale up, only down
    
    setScale(newScale)
    setDisplaySize({
      width: naturalWidth * newScale,
      height: naturalHeight * newScale
    })
  }, [])

  // Convert screen coordinates to normalized coordinates
  const screenToNormalized = useCallback((screenX, screenY) => {
    if (!imageSize.width || !imageSize.height) return { x: 0, y: 0 }
    
    const rect = canvasRef.current.getBoundingClientRect()
    const x = (screenX - rect.left) / scale
    const y = (screenY - rect.top) / scale
    
    return {
      x: Math.max(0, Math.min(1, x / imageSize.width)),
      y: Math.max(0, Math.min(1, y / imageSize.height))
    }
  }, [imageSize, scale])

  // Convert normalized coordinates to screen coordinates
  const normalizedToScreen = useCallback((normalizedX, normalizedY) => {
    return {
      x: normalizedX * imageSize.width * scale,
      y: normalizedY * imageSize.height * scale
    }
  }, [imageSize, scale])

  // Start drawing
  const startDrawing = useCallback((event) => {
    if (!selectedImage || !scribbleMode) return
    
    const coords = screenToNormalized(event.clientX, event.clientY)
    setCurrentStroke({
      id: Date.now(),
      points: [coords],
      color: '#ff0000',
      width: 2
    })
    setIsDrawing(true)
  }, [selectedImage, scribbleMode, screenToNormalized])

  // Draw
  const draw = useCallback((event) => {
    if (!isDrawing || !currentStroke) return
    
    const coords = screenToNormalized(event.clientX, event.clientY)
    setCurrentStroke(prev => ({
      ...prev,
      points: [...prev.points, coords]
    }))
  }, [isDrawing, currentStroke, screenToNormalized])

  // Stop drawing
  const stopDrawing = useCallback(() => {
    if (currentStroke && currentStroke.points.length > 1) {
      setStrokes(prev => [...prev, currentStroke])
    }
    setCurrentStroke(null)
    setIsDrawing(false)
  }, [currentStroke])

  // Handle mouse events
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const handleMouseDown = (e) => startDrawing(e)
    const handleMouseMove = (e) => draw(e)
    const handleMouseUp = () => stopDrawing()
    const handleMouseLeave = () => stopDrawing()

    canvas.addEventListener('mousedown', handleMouseDown)
    canvas.addEventListener('mousemove', handleMouseMove)
    canvas.addEventListener('mouseup', handleMouseUp)
    canvas.addEventListener('mouseleave', handleMouseLeave)

    return () => {
      canvas.removeEventListener('mousedown', handleMouseDown)
      canvas.removeEventListener('mousemove', handleMouseMove)
      canvas.removeEventListener('mouseup', handleMouseUp)
      canvas.removeEventListener('mouseleave', handleMouseLeave)
    }
  }, [startDrawing, draw, stopDrawing])

  // Handle touch events
  // useEffect(() => {
  //   const canvas = canvasRef.current
  //   if (!canvas) return

  //   const handleTouchStart = (e) => {
  //     e.preventDefault()
  //     const touch = e.touches[0]
  //     startDrawing({ clientX: touch.clientX, clientY: touch.clientY })
  //   }

  //   const handleTouchMove = (e) => {
  //     e.preventDefault()
  //     const touch = e.touches[0]
  //     draw({ clientX: touch.clientX, clientY: touch.clientY })
  //   }

  //   const handleTouchEnd = (e) => {
  //     e.preventDefault()
  //     stopDrawing()
  //   }

  //   canvas.addEventListener('touchstart', handleTouchStart, { passive: false })
  //   canvas.addEventListener('touchmove', handleTouchMove, { passive: false })
  //   canvas.addEventListener('touchend', handleTouchEnd, { passive: false })

  //   return () => {
  //     canvas.removeEventListener('touchstart', handleTouchStart)
  //     canvas.removeEventListener('touchmove', handleTouchMove)
  //     canvas.removeEventListener('touchend', handleTouchEnd)
  //   }
  // }, [startDrawing, draw, stopDrawing])

  // Render canvas
  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas || !imageSize.width || !imageSize.height) return

    const ctx = canvas.getContext('2d')
    ctx.clearRect(0, 0, canvas.width, canvas.height)



    // Draw all strokes
    const allStrokes = [...strokes, ...(currentStroke ? [currentStroke] : [])]
    
    allStrokes.forEach(stroke => {
      if (stroke.points.length < 2) return
      
      ctx.beginPath()
      ctx.strokeStyle = stroke.color
      ctx.lineWidth = stroke.width
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      
      const startPoint = normalizedToScreen(stroke.points[0].x, stroke.points[0].y)
      ctx.moveTo(startPoint.x, startPoint.y)
      
      for (let i = 1; i < stroke.points.length; i++) {
        const point = normalizedToScreen(stroke.points[i].x, stroke.points[i].y)
        ctx.lineTo(point.x, point.y)
      }
      
      ctx.stroke()
    })

  }, [strokes, currentStroke, imageSize, normalizedToScreen])

  // Render canvas when dependencies change
  useEffect(() => {
    renderCanvas()
  }, [renderCanvas])



  // Save strokes to JSON
  const saveStrokes = () => {
    const data = {
      strokes,
      imageSize,
      timestamp: new Date().toISOString()
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'scribble-strokes.json'
    a.click()
    URL.revokeObjectURL(url)
  }

  // Load strokes from JSON
  const loadStrokes = (event) => {
    const file = event.target.files[0]
    if (file) {
      const reader = new FileReader()
      reader.onload = (e) => {
        try {
          const data = JSON.parse(e.target.result)
          setStrokes(data.strokes || [])
          if (data.imageSize) {
            setImageSize(data.imageSize)
            // Recalculate display size for loaded image
            const scaleX = CONTAINER_WIDTH / data.imageSize.width
            const scaleY = CONTAINER_HEIGHT / data.imageSize.height
            const newScale = Math.min(scaleX, scaleY, 1)
            setScale(newScale)
            setDisplaySize({
              width: data.imageSize.width * newScale,
              height: data.imageSize.height * newScale
            })
          }
        } catch (error) {
          console.error('Error loading strokes:', error)
          alert('Error loading strokes file')
        }
      }
      reader.readAsText(file)
    }
  }

  // Clear all strokes
  const clearStrokes = () => {
    setStrokes([])
    setCurrentStroke(null)
  }

  return (
    <div className="scribble-container">
      <div className="controls">
        <div className="control-group">
          <label htmlFor="image-upload">Upload Image:</label>
          <input
            id="image-upload"
            type="file"
            accept="image/*"
            onChange={handleImageSelect}
          />
        </div>
        
        <div className="control-group">
          <button 
            onClick={() => setScribbleMode(!scribbleMode)}
            className={scribbleMode ? 'active' : 'inactive'}
          >
            {scribbleMode ? '✏️ Scribble ON' : '👁️ Scribble OFF'}
          </button>
        </div>
        
        
        <div className="control-group">
          <button onClick={saveStrokes} disabled={strokes.length === 0}>
            Save Strokes
          </button>
          <label htmlFor="load-strokes" className="load-button">
            Load Strokes
            <input
              id="load-strokes"
              type="file"
              accept=".json"
              onChange={loadStrokes}
              style={{ display: 'none' }}
            />
          </label>
          <button onClick={clearStrokes} disabled={strokes.length === 0}>
            Clear All
          </button>
        </div>
      </div>

      <div className="canvas-container" style={{ width: CONTAINER_WIDTH, height: CONTAINER_HEIGHT }}>
        {selectedImage ? (
          <>
            <img
              ref={imageRef}
              src={selectedImage}
              alt="Uploaded image"
              onLoad={handleImageLoad}
              style={{
                width: displaySize.width,
                height: displaySize.height,

                position: 'absolute',
                top: 0,
                left: 0,
                pointerEvents: 'none'
              }}
            />
            <canvas
              ref={canvasRef}
              width={displaySize.width}
              height={displaySize.height}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                cursor: scribbleMode ? 'crosshair' : 'default',
                border: scribbleMode ? '2px solid #28a745' : '2px solid #dc3545',
                opacity: scribbleMode ? 1 : 0.7
              }}
            />
          </>
        ) : (
          <div className="upload-prompt">
            <p>Upload an image to start drawing</p>
            <p>Container: {CONTAINER_WIDTH} × {CONTAINER_HEIGHT}px</p>
          </div>
        )}
      </div>

      <div className="info">
        <p>Image: {imageSize.width} × {imageSize.height}px | Display: {displaySize.width.toFixed(0)} × {displaySize.height.toFixed(0)}px | Scale: {(scale * 100).toFixed(0)}%</p>

        <p>Mode: {scribbleMode ? '✏️ Drawing' : '👁️ Viewing'} | Strokes: {strokes.length} | Current: {currentStroke ? 'Drawing' : 'Idle'}</p>
      </div>
    </div>
  )
}

export default App
