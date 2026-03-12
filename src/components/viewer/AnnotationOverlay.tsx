import { useRef, useState, useEffect, useCallback } from 'react';
import { Stage, Layer, Line, Rect, Circle, Arrow, Text, Group } from 'react-konva';
import type Konva from 'konva';
import type { AnnotationToolType } from '../../types/feedback';

/**
 * Find the Spine canvas element that sits below the annotation overlay.
 * It's the <canvas> inside the same parent container.
 */
function findSpineCanvas(overlayEl: HTMLElement | null): HTMLCanvasElement | null {
    if (!overlayEl) return null;
    const parent = overlayEl.parentElement;
    if (!parent) return null;
    // SpineViewer renders inside a <div> > <canvas>. The overlay is a sibling <div> (Konva container).
    return parent.querySelector('canvas') as HTMLCanvasElement | null;
}

export interface AnnotationItem {
    id: string;
    type: AnnotationToolType;
    points?: number[];   // world coords
    x?: number;          // world coords
    y?: number;          // world coords
    width?: number;      // world units
    height?: number;     // world units
    radius?: number;     // world units
    text?: string;
    color: string;
    strokeWidth: number; // world units
}

export interface CameraState {
    x: number;      // camera center X in world
    y: number;      // camera center Y in world
    zoom: number;   // world units per pixel (higher = more zoomed out)
    viewW: number;  // canvas pixel width
    viewH: number;  // canvas pixel height
}

interface AnnotationOverlayProps {
    width: number;
    height: number;
    activeTool: AnnotationToolType;
    annotations: AnnotationItem[];
    onAnnotationsChange: (annotations: AnnotationItem[]) => void;
    onAnnotationComplete?: (annotation: AnnotationItem) => void;
    color?: string;
    strokeWidth?: number;
    camera?: CameraState | null;
}

/**
 * Convert screen pixel coords → annotation world coords.
 *
 * Spine camera maps world→screen:
 *   screenX = (worldX - camX) / zoom + viewW/2
 *   screenY = viewH/2 - (worldY - camY) / zoom    (Y inverted: Spine Y-up, screen Y-down)
 *
 * So screen→world (annotation world has Y-down to keep text upright):
 *   annWorldX = (screenX - viewW/2) * zoom + camX
 *   annWorldY = (screenY - viewH/2) * zoom - camY   (store with Y-down)
 */
function screenToWorld(sx: number, sy: number, cam: CameraState) {
    return {
        x: (sx - cam.viewW / 2) * cam.zoom + cam.x,
        y: (sy - cam.viewH / 2) * cam.zoom - cam.y,
    };
}

export default function AnnotationOverlay({
    width,
    height,
    activeTool,
    annotations,
    onAnnotationsChange,
    onAnnotationComplete,
    color = '#FF4444',
    strokeWidth = 3,
    camera,
}: AnnotationOverlayProps) {
    const stageRef = useRef<Konva.Stage>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const textInputRef = useRef<HTMLTextAreaElement>(null);
    const [isDrawing, setIsDrawing] = useState(false);
    const [currentAnnotation, setCurrentAnnotation] = useState<AnnotationItem | null>(null);
    const [selectedId, setSelectedId] = useState<string | null>(null);

    // Inline text input state (replaces prompt())
    const [textInput, setTextInput] = useState<{
        visible: boolean;
        screenX: number;
        screenY: number;
        worldX: number;
        worldY: number;
        value: string;
        pendingAnnotation: AnnotationItem | null;
    }>({ visible: false, screenX: 0, screenY: 0, worldX: 0, worldY: 0, value: '', pendingAnnotation: null });

    const generateId = () => `ann-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    // Forward wheel events from overlay to Spine canvas for zoom
    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        const handleWheel = (e: WheelEvent) => {
            // Find the Spine canvas underneath
            const spineCanvas = findSpineCanvas(container);
            if (!spineCanvas) return;

            // Prevent the overlay from consuming the wheel event
            e.preventDefault();
            e.stopPropagation();

            // Re-dispatch the same wheel event to the Spine canvas
            const clonedEvent = new WheelEvent('wheel', {
                deltaX: e.deltaX,
                deltaY: e.deltaY,
                deltaZ: e.deltaZ,
                deltaMode: e.deltaMode,
                clientX: e.clientX,
                clientY: e.clientY,
                screenX: e.screenX,
                screenY: e.screenY,
                bubbles: false,
                cancelable: true,
            });
            spineCanvas.dispatchEvent(clonedEvent);
        };

        // Forward right-click + middle-click mousedown for panning
        const handleMouseDown = (e: MouseEvent) => {
            // Right-click (button 2) or middle-click (button 1) → forward for pan
            if (e.button === 1 || e.button === 2) {
                const spineCanvas = findSpineCanvas(container);
                if (!spineCanvas) return;

                e.preventDefault();
                e.stopPropagation();

                const clonedEvent = new MouseEvent('mousedown', {
                    button: e.button,
                    buttons: e.buttons,
                    clientX: e.clientX,
                    clientY: e.clientY,
                    screenX: e.screenX,
                    screenY: e.screenY,
                    altKey: e.altKey,
                    ctrlKey: e.ctrlKey,
                    metaKey: e.metaKey,
                    shiftKey: e.shiftKey,
                    bubbles: false,
                    cancelable: true,
                });
                spineCanvas.dispatchEvent(clonedEvent);
            }
        };

        const handleContextMenu = (e: MouseEvent) => {
            e.preventDefault();
        };

        container.addEventListener('wheel', handleWheel, { passive: false });
        container.addEventListener('mousedown', handleMouseDown, { capture: true });
        container.addEventListener('contextmenu', handleContextMenu);

        return () => {
            container.removeEventListener('wheel', handleWheel);
            container.removeEventListener('mousedown', handleMouseDown, { capture: true });
            container.removeEventListener('contextmenu', handleContextMenu);
        };
    }, []);

    // Get pointer in world coordinates
    const getPointerWorld = useCallback((e: Konva.KonvaEventObject<MouseEvent>) => {
        const stage = stageRef.current;
        if (!stage) return { x: 0, y: 0 };
        const pos = stage.getPointerPosition();
        if (!pos) return { x: 0, y: 0 };

        // pos is in screen pixels
        if (camera) {
            return screenToWorld(pos.x, pos.y, camera);
        }
        return { x: pos.x, y: pos.y };
    }, [camera]);

    // World stroke width (scale with zoom so it looks consistent on screen)
    const worldStrokeWidth = camera ? strokeWidth * camera.zoom : strokeWidth;

    const handleMouseDown = useCallback((e: Konva.KonvaEventObject<MouseEvent>) => {
        // Ignore right-click / middle-click — those are for panning
        const nativeEvent = e.evt;
        if (nativeEvent.button === 1 || nativeEvent.button === 2) return;

        if (activeTool === 'select') {
            if (e.target === e.target.getStage()) {
                setSelectedId(null);
            }
            return;
        }

        const pos = getPointerWorld(e);
        setIsDrawing(true);

        const newAnnotation: AnnotationItem = {
            id: generateId(),
            type: activeTool,
            color,
            strokeWidth: worldStrokeWidth,
        };

        switch (activeTool) {
            case 'pen':
                newAnnotation.points = [pos.x, pos.y];
                break;
            case 'rectangle':
                newAnnotation.x = pos.x;
                newAnnotation.y = pos.y;
                newAnnotation.width = 0;
                newAnnotation.height = 0;
                break;
            case 'circle':
                newAnnotation.x = pos.x;
                newAnnotation.y = pos.y;
                newAnnotation.radius = 0;
                break;
            case 'arrow':
                newAnnotation.points = [pos.x, pos.y, pos.x, pos.y];
                break;
            case 'text': {
                // Show inline text input at click position
                const stage = stageRef.current;
                const stagePos = stage?.getPointerPosition();
                newAnnotation.x = pos.x;
                newAnnotation.y = pos.y;
                setTextInput({
                    visible: true,
                    screenX: stagePos?.x ?? 0,
                    screenY: stagePos?.y ?? 0,
                    worldX: pos.x,
                    worldY: pos.y,
                    value: '',
                    pendingAnnotation: newAnnotation,
                });
                setIsDrawing(false);
                // Focus the textarea after render
                setTimeout(() => textInputRef.current?.focus(), 30);
                return;
            }
            case 'pin':
                newAnnotation.x = pos.x;
                newAnnotation.y = pos.y;
                const pinned = [...annotations, newAnnotation];
                onAnnotationsChange(pinned);
                onAnnotationComplete?.(newAnnotation);
                setIsDrawing(false);
                return;
        }

        setCurrentAnnotation(newAnnotation);
    }, [activeTool, annotations, color, worldStrokeWidth, getPointerWorld, onAnnotationsChange, onAnnotationComplete]);

    const handleMouseMove = useCallback((e: Konva.KonvaEventObject<MouseEvent>) => {
        if (!isDrawing || !currentAnnotation) return;

        const pos = getPointerWorld(e);

        switch (currentAnnotation.type) {
            case 'pen':
                setCurrentAnnotation(prev => ({
                    ...prev!,
                    points: [...(prev?.points || []), pos.x, pos.y],
                }));
                break;
            case 'rectangle':
                setCurrentAnnotation(prev => ({
                    ...prev!,
                    width: pos.x - (prev?.x || 0),
                    height: pos.y - (prev?.y || 0),
                }));
                break;
            case 'circle': {
                const dx = pos.x - (currentAnnotation.x || 0);
                const dy = pos.y - (currentAnnotation.y || 0);
                setCurrentAnnotation(prev => ({
                    ...prev!,
                    radius: Math.sqrt(dx * dx + dy * dy),
                }));
                break;
            }
            case 'arrow':
                setCurrentAnnotation(prev => {
                    const pts = prev?.points || [0, 0, 0, 0];
                    return { ...prev!, points: [pts[0], pts[1], pos.x, pos.y] };
                });
                break;
        }
    }, [isDrawing, currentAnnotation, getPointerWorld]);

    const handleMouseUp = useCallback(() => {
        if (!isDrawing || !currentAnnotation) return;
        setIsDrawing(false);

        let isValid = false;
        const worldMinSize = camera ? 5 * camera.zoom : 5;

        switch (currentAnnotation.type) {
            case 'pen':
                isValid = (currentAnnotation.points?.length || 0) > 4;
                break;
            case 'rectangle':
                isValid = Math.abs(currentAnnotation.width || 0) > worldMinSize ||
                    Math.abs(currentAnnotation.height || 0) > worldMinSize;
                break;
            case 'circle':
                isValid = (currentAnnotation.radius || 0) > worldMinSize * 0.5;
                break;
            case 'arrow':
                isValid = (currentAnnotation.points?.length || 0) >= 4;
                break;
        }

        if (isValid) {
            const updated = [...annotations, currentAnnotation];
            onAnnotationsChange(updated);
            onAnnotationComplete?.(currentAnnotation);
        }
        setCurrentAnnotation(null);
    }, [isDrawing, currentAnnotation, annotations, camera, onAnnotationsChange, onAnnotationComplete]);

    // Commit inline text input
    const commitTextInput = useCallback(() => {
        if (!textInput.visible || !textInput.pendingAnnotation) return;
        const trimmed = textInput.value.trim();
        if (trimmed) {
            const ann: AnnotationItem = {
                ...textInput.pendingAnnotation,
                text: trimmed,
            };
            const updated = [...annotations, ann];
            onAnnotationsChange(updated);
            onAnnotationComplete?.(ann);
        }
        setTextInput(prev => ({ ...prev, visible: false, value: '', pendingAnnotation: null }));
    }, [textInput, annotations, onAnnotationsChange, onAnnotationComplete]);

    // Keyboard delete
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
                onAnnotationsChange(annotations.filter(a => a.id !== selectedId));
                setSelectedId(null);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [selectedId, annotations, onAnnotationsChange]);

    /**
     * Compute the Konva Group transform that maps world coords → screen pixels.
     *
     * World→screen:
     *   screenX = (annWorldX - camX) / zoom + viewW/2
     *   screenY = (annWorldY + camY) / zoom + viewH/2
     *
     * Konva Group: screen = (world - offset) * scale + position
     *   offsetX = camX,  scaleX = 1/zoom,  groupX = viewW/2
     *   offsetY = -camY, scaleY = 1/zoom,  groupY = viewH/2
     */
    const groupTransform = camera ? {
        x: camera.viewW / 2,
        y: camera.viewH / 2,
        offsetX: camera.x,
        offsetY: -camera.y,
        scaleX: 1 / camera.zoom,
        scaleY: 1 / camera.zoom,
    } : {
        x: 0, y: 0, offsetX: 0, offsetY: 0, scaleX: 1, scaleY: 1,
    };

    const renderAnnotation = (ann: AnnotationItem) => {
        const isSelected = selectedId === ann.id;
        const baseProps = {
            key: ann.id,
            stroke: ann.color,
            strokeWidth: ann.strokeWidth,
            onClick: () => activeTool === 'select' && setSelectedId(ann.id),
            opacity: isSelected ? 1 : 0.85,
            dash: isSelected ? [8 * (camera?.zoom || 1), 4 * (camera?.zoom || 1)] : undefined,
        };

        const pinRadius = camera ? 12 * camera.zoom : 12;
        const textFontSize = camera ? 24 * camera.zoom : 24;
        const pinFontSize = camera ? 11 * camera.zoom : 11;

        switch (ann.type) {
            case 'pen':
                return (
                    <Line
                        {...baseProps}
                        points={ann.points || []}
                        tension={0.4}
                        lineCap="round"
                        lineJoin="round"
                        globalCompositeOperation="source-over"
                    />
                );
            case 'rectangle':
                return (
                    <Rect
                        {...baseProps}
                        x={ann.x || 0}
                        y={ann.y || 0}
                        width={ann.width || 0}
                        height={ann.height || 0}
                        fill="transparent"
                        cornerRadius={2 * (camera?.zoom || 1)}
                    />
                );
            case 'circle':
                return (
                    <Circle
                        {...baseProps}
                        x={ann.x || 0}
                        y={ann.y || 0}
                        radius={ann.radius || 0}
                        fill="transparent"
                    />
                );
            case 'arrow':
                return (
                    <Arrow
                        {...baseProps}
                        points={ann.points || []}
                        pointerLength={12 * (camera?.zoom || 1)}
                        pointerWidth={10 * (camera?.zoom || 1)}
                        fill={ann.color}
                    />
                );
            case 'text':
                return (
                    <Text
                        key={ann.id}
                        x={ann.x || 0}
                        y={ann.y || 0}
                        text={ann.text || ''}
                        fontSize={textFontSize}
                        fontFamily="Inter, sans-serif"
                        fill={ann.color}
                        padding={4 * (camera?.zoom || 1)}
                        onClick={() => activeTool === 'select' && setSelectedId(ann.id)}
                    />
                );
            case 'pin':
                return (
                    <Group key={ann.id} x={ann.x || 0} y={ann.y || 0}
                        onClick={() => activeTool === 'select' && setSelectedId(ann.id)}
                    >
                        <Circle
                            radius={pinRadius}
                            fill={ann.color}
                            stroke="#fff"
                            strokeWidth={2 * (camera?.zoom || 1)}
                            shadowColor="rgba(0,0,0,0.3)"
                            shadowBlur={4 * (camera?.zoom || 1)}
                            shadowOffset={{ x: 0, y: 2 * (camera?.zoom || 1) }}
                        />
                        <Text
                            text={String(annotations.filter(a => a.type === 'pin').indexOf(ann) + 1)}
                            fontSize={pinFontSize}
                            fontFamily="Inter, sans-serif"
                            fill="#fff"
                            fontStyle="bold"
                            align="center"
                            verticalAlign="middle"
                            width={24 * (camera?.zoom || 1)}
                            height={24 * (camera?.zoom || 1)}
                            offsetX={12 * (camera?.zoom || 1)}
                            offsetY={12 * (camera?.zoom || 1)}
                        />
                    </Group>
                );
            default:
                return null;
        }
    };

    const cursorStyle = activeTool === 'select' ? 'default' : 'crosshair';

    // In select mode: only enable pointer events if there are annotations to interact with
    // In drawing modes: always capture pointer events (but wheel/right-click are forwarded)
    const shouldCapture = activeTool !== 'select' || annotations.length > 0;

    return (
        <div
            ref={containerRef}
            style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: width,
                height: height,
                pointerEvents: shouldCapture ? 'auto' : 'none',
            }}
        >
            {/* Inline text input overlay */}
            {textInput.visible && (
                <textarea
                    ref={textInputRef}
                    value={textInput.value}
                    onChange={e => setTextInput(prev => ({ ...prev, value: e.target.value }))}
                    onKeyDown={e => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            commitTextInput();
                        } else if (e.key === 'Escape') {
                            setTextInput(prev => ({ ...prev, visible: false, value: '', pendingAnnotation: null }));
                        }
                        e.stopPropagation(); // prevent Konva / page shortcuts
                    }}
                    onBlur={() => commitTextInput()}
                    placeholder="Type text…"
                    style={{
                        position: 'absolute',
                        left: textInput.screenX,
                        top: textInput.screenY,
                        minWidth: 120,
                        minHeight: 32,
                        maxWidth: 320,
                        padding: '4px 8px',
                        fontFamily: 'Inter, sans-serif',
                        fontSize: 14,
                        color: color,
                        background: 'rgba(0,0,0,0.75)',
                        border: `2px solid ${color}`,
                        borderRadius: 4,
                        outline: 'none',
                        resize: 'both',
                        zIndex: 100,
                        caretColor: color,
                        lineHeight: '1.3',
                    }}
                />
            )}

            <Stage
                ref={stageRef}
                width={width}
                height={height}
                style={{
                    cursor: cursorStyle,
                }}
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
                onMouseLeave={handleMouseUp}
            >
                <Layer>
                    <Group {...groupTransform}>
                        {annotations.map(renderAnnotation)}
                        {currentAnnotation && renderAnnotation(currentAnnotation)}
                    </Group>
                </Layer>
            </Stage>
        </div>
    );
}
