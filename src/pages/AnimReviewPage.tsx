import { useState, useRef, useCallback, useEffect } from 'react';
import {
    FolderOpen, Play, Pause, SkipForward, SkipBack, Pencil, Square, Circle,
    Type, ArrowUp, MapPin, MousePointer, Maximize2, ChevronsLeft, ChevronsRight,
    MessageSquare, Film, ChevronLeft, ChevronRight, Search,
    Eye, FlipHorizontal2, Grid3x3, Layers, Settings, HelpCircle,
    Scissors, Copy, ClipboardPaste, Trash2
} from 'lucide-react';
import type { AnnotationToolType } from '../types/feedback';
import FeedbackPanel from '../components/feedback/FeedbackPanel';
import SpineViewer, { type SpineViewerHandle } from '../components/viewer/SpineViewer';
import AnnotationOverlay, { type AnnotationItem, type CameraState } from '../components/viewer/AnnotationOverlay';
import ColorPalette from '../components/viewer/ColorPalette';

interface SpineFiles {
    skeleton: File;
    atlas: File;
    texture: File;
}

export default function AnimReviewPage() {
    const [spineFiles, setSpineFiles] = useState<SpineFiles | null>(null);
    const [assetName, setAssetName] = useState('');
    const [animations, setAnimations] = useState<string[]>([]);
    const [currentAnimation, setCurrentAnimation] = useState('');
    const [skins, setSkins] = useState<string[]>([]);
    const [currentSkin, setCurrentSkin] = useState('');
    const [isPlaying, setIsPlaying] = useState(true);
    const [currentFrame, setCurrentFrame] = useState(0);
    const [totalFrames, setTotalFrames] = useState(0);
    const [speed, setSpeed] = useState(1);
    const [activeTool, setActiveTool] = useState<AnnotationToolType>('select');
    const [showNotes, setShowNotes] = useState(true);
    const [loading, setLoading] = useState(false);
    const [dragOver, setDragOver] = useState(false);
    const [spineVersion, setSpineVersion] = useState<'4.2' | '3.8'>('4.2');
    const [loadError, setLoadError] = useState<string | null>(null);
    // Annotations keyed by "animationName:::frameNumber" to isolate per-animation
    const [frameAnnotations, setFrameAnnotations] = useState<Record<string, AnnotationItem[]>>({});
    const [annotationColor, setAnnotationColor] = useState('#FF4444');
    const [showAnimList, setShowAnimList] = useState(true);
    const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
    const [showGrid, setShowGrid] = useState(false);

    const spineRef = useRef<SpineViewerHandle>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const canvasAreaRef = useRef<HTMLDivElement>(null);
    const [canvasSize, setCanvasSize] = useState({ w: 800, h: 600 });
    const cameraRef = useRef<CameraState | null>(null);
    const [camera, setCamera] = useState<CameraState | null>(null);
    const [frameInputValue, setFrameInputValue] = useState('');
    const [isEditingFrame, setIsEditingFrame] = useState(false);
    const [timelineHoverFrame, setTimelineHoverFrame] = useState<number | null>(null);
    const [timelineHoverX, setTimelineHoverX] = useState(0);


    // Timeline scrubbing refs (avoid re-renders during drag)
    const isDraggingTimeline = useRef(false);
    const trackAreaRef = useRef<HTMLDivElement>(null);
    const scrubRafRef = useRef<number>(0);
    const wasPlayingBeforeScrub = useRef(false);

    // Global drag-to-scrub listeners (RAF-batched for smooth performance)
    useEffect(() => {
        const handleMouseMove = (e: MouseEvent) => {
            if (!isDraggingTimeline.current || !trackAreaRef.current) return;

            const rect = trackAreaRef.current.getBoundingClientRect();
            const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            const frame = Math.round(pct * totalFrames);

            // Cancel previous pending RAF to avoid queue build-up
            cancelAnimationFrame(scrubRafRef.current);
            scrubRafRef.current = requestAnimationFrame(() => {
                spineRef.current?.goToFrame(frame);
                setCurrentFrame(frame);
            });
        };

        const handleMouseUp = () => {
            if (!isDraggingTimeline.current) return;
            isDraggingTimeline.current = false;
            cancelAnimationFrame(scrubRafRef.current);
            setTimelineHoverFrame(null);

            // Resume playback if it was playing before scrub
            if (wasPlayingBeforeScrub.current) {
                setIsPlaying(true);
            }
        };

        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);
        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
            cancelAnimationFrame(scrubRafRef.current);
        };
    }, [totalFrames]);

    const handleFileUpload = useCallback(async (files: FileList) => {
        setLoading(true);
        setLoadError(null);
        try {
            const fileMap: Record<string, File> = {};
            for (let i = 0; i < files.length; i++) {
                const f = files[i];
                const name = f.name.toLowerCase();
                if (name.endsWith('.json')) fileMap['skeleton'] = f;
                else if (name.endsWith('.skel') || name.endsWith('.skel.bytes')) fileMap['skeleton'] = f;
                else if (name.endsWith('.atlas') || name.endsWith('.atlas.txt')) fileMap['atlas'] = f;
                else if (name.endsWith('.png')) fileMap['texture'] = f;
            }

            if (!fileMap['skeleton'] || !fileMap['atlas'] || !fileMap['texture']) {
                setLoadError('Folder must contain: .json/.skel/.skel.bytes + .atlas/.atlas.txt + .png');
                setLoading(false);
                return;
            }

            if (fileMap['skeleton'].name.endsWith('.json')) {
                const text = await fileMap['skeleton'].text();
                try {
                    const json = JSON.parse(text);
                    const ver = json.skeleton?.spine || '';
                    setSpineVersion(ver.startsWith('3.') ? '3.8' : '4.2');
                } catch { /* not valid json */ }
            }

            const baseName = fileMap['skeleton'].name.replace(/\.(json|skel)$/, '');
            setAssetName(baseName);
            setSpineFiles({
                skeleton: fileMap['skeleton'],
                atlas: fileMap['atlas'],
                texture: fileMap['texture'],
            });
        } catch (err) {
            console.error('Failed to load Spine asset:', err);
            setLoadError('Failed to load Spine asset');
        } finally {
            setLoading(false);
        }
    }, []);

    const readFolderEntries = (entry: FileSystemDirectoryEntry): Promise<File[]> => {
        return new Promise((resolve) => {
            const reader = entry.createReader();
            const files: File[] = [];
            const readEntries = () => {
                reader.readEntries(async (entries) => {
                    if (entries.length === 0) {
                        resolve(files);
                        return;
                    }
                    for (const e of entries) {
                        if (e.isFile) {
                            const file = await new Promise<File>((res) =>
                                (e as FileSystemFileEntry).file(res)
                            );
                            files.push(file);
                        }
                    }
                    readEntries();
                });
            };
            readEntries();
        });
    };

    const handleDrop = useCallback(async (e: React.DragEvent) => {
        e.preventDefault();
        setDragOver(false);

        const items = e.dataTransfer.items;
        if (items && items.length > 0) {
            const firstItem = items[0].webkitGetAsEntry?.();
            if (firstItem && firstItem.isDirectory) {
                const files = await readFolderEntries(firstItem as FileSystemDirectoryEntry);
                const dt = new DataTransfer();
                files.forEach(f => dt.items.add(f));
                handleFileUpload(dt.files);
                return;
            }
        }

        if (e.dataTransfer.files.length > 0) {
            handleFileUpload(e.dataTransfer.files);
        }
    }, [handleFileUpload]);

    const handleSpineLoaded = useCallback((info: { animations: string[]; skins: string[]; fps: number; duration: number }) => {
        setAnimations(info.animations);
        setCurrentAnimation(info.animations[0] || '');
        setSkins(info.skins);
        setCurrentSkin(info.skins[0] || '');
        setTotalFrames(Math.ceil(info.duration * info.fps));
        setCurrentFrame(0);
        setLoading(false);
    }, []);

    // Switch animation safely: reset frame, pause, let SpineViewer handle the rest
    const handleAnimationSwitch = useCallback((animName: string) => {
        if (animName === currentAnimation) return;
        setIsPlaying(false);
        setCurrentFrame(0);
        setCurrentAnimation(animName);
        // SpineViewer will fire onFrameUpdate with new total after setting the animation
        // Small delay then resume
        setTimeout(() => {
            spineRef.current?.goToFrame(0);
            setIsPlaying(true);
        }, 50);
    }, [currentAnimation]);

    const handleFrameUpdate = useCallback((frame: number, total: number) => {
        setCurrentFrame(frame);
        if (total !== totalFrames) setTotalFrames(total);
    }, [totalFrames]);

    const stepFrame = useCallback((direction: 1 | -1) => {
        setIsPlaying(false);
        const next = direction === 1
            ? Math.min(totalFrames, currentFrame + 1)
            : Math.max(0, currentFrame - 1);
        spineRef.current?.goToFrame(next);
        setCurrentFrame(next);
    }, [currentFrame, totalFrames]);

    const jumpToFrame = useCallback((frame: number) => {
        const clamped = Math.max(0, Math.min(totalFrames, frame));
        setIsPlaying(false);
        spineRef.current?.goToFrame(clamped);
        setCurrentFrame(clamped);
    }, [totalFrames]);

    // Copy current frame (Spine + annotations) to clipboard
    const copyFrameToClipboard = useCallback(async () => {
        const container = canvasAreaRef.current;
        if (!container) return;

        // Find all canvas elements: Spine (WebGL) + Konva (2D)
        const canvases = container.querySelectorAll('canvas');
        if (canvases.length === 0) return;

        // Use the CSS display size of the container as the common output size.
        // Each canvas may have different internal pixel resolutions (e.g., Konva
        // scales by devicePixelRatio), so we need to draw each one stretched to
        // the same output size.
        const containerRect = container.getBoundingClientRect();
        const outW = Math.floor(containerRect.width);
        const outH = Math.floor(containerRect.height);

        const compositeCanvas = document.createElement('canvas');
        compositeCanvas.width = outW;
        compositeCanvas.height = outH;
        const ctx = compositeCanvas.getContext('2d');
        if (!ctx) return;

        // Fill with the canvas background color (matches viewer's dark gray)
        ctx.fillStyle = '#3a3f50';
        ctx.fillRect(0, 0, outW, outH);

        // Draw each canvas layer, scaling from its internal resolution to output
        canvases.forEach(c => {
            try {
                // drawImage(source, dx, dy, dw, dh) stretches to fit output
                ctx.drawImage(c, 0, 0, outW, outH);
            } catch {
                // WebGL canvas may throw if context is lost
            }
        });

        // Add frame info watermark (subtle, bottom-right)
        ctx.save();
        ctx.font = '12px Inter, sans-serif';
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.textAlign = 'right';
        const label = `${assetName} · ${currentAnimation} · F${currentFrame}`;
        ctx.fillText(label, outW - 8, outH - 8);
        ctx.restore();

        try {
            // Convert to blob and copy to clipboard
            const blob = await new Promise<Blob | null>(resolve =>
                compositeCanvas.toBlob(resolve, 'image/png')
            );
            if (!blob) throw new Error('Failed to create image');

            await navigator.clipboard.write([
                new ClipboardItem({ 'image/png': blob })
            ]);
            setToast({ message: `Frame ${currentFrame} copied! Paste into Slack, ClickUp, etc.`, type: 'success' });
        } catch (err) {
            console.error('Copy failed:', err);
            // Fallback: download the image
            const url = compositeCanvas.toDataURL('image/png');
            const a = document.createElement('a');
            a.href = url;
            a.download = `${assetName}_${currentAnimation}_f${currentFrame}.png`;
            a.click();
            setToast({ message: 'Clipboard not available — image downloaded instead', type: 'error' });
        }

        // Auto-dismiss toast
        setTimeout(() => setToast(null), 3000);
    }, [assetName, currentAnimation, currentFrame]);

    // Keyboard shortcuts
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

            switch (e.key) {
                case 'ArrowRight':
                    e.preventDefault();
                    stepFrame(1);
                    break;
                case 'ArrowLeft':
                    e.preventDefault();
                    stepFrame(-1);
                    break;
                case ' ':
                    e.preventDefault();
                    setIsPlaying(p => !p);
                    break;
                case 'Home':
                    e.preventDefault();
                    jumpToFrame(0);
                    break;
                case 'End':
                    e.preventDefault();
                    jumpToFrame(totalFrames);
                    break;
                case 'c':
                    if (e.ctrlKey || e.metaKey) {
                        e.preventDefault();
                        copyFrameToClipboard();
                    }
                    break;
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [stepFrame, jumpToFrame, totalFrames]);

    // Build composite key for current animation+frame
    const annKey = (anim: string, frame: number) => `${anim}:::${frame}`;

    const annotatedFrames = Object.keys(frameAnnotations)
        .filter(k => k.startsWith(`${currentAnimation}:::`) && frameAnnotations[k]?.length > 0)
        .map(k => Number(k.split(':::')[1]));

    const currentAnnotations = frameAnnotations[annKey(currentAnimation, currentFrame)] || [];

    const handleAnnotationsChange = useCallback((newAnnotations: AnnotationItem[]) => {
        setFrameAnnotations(prev => ({
            ...prev,
            [annKey(currentAnimation, currentFrame)]: newAnnotations,
        }));
    }, [currentFrame, currentAnimation]);

    // Count annotations per animation for badges
    const animAnnotationCounts = animations.reduce<Record<string, number>>((acc, anim) => {
        acc[anim] = Object.keys(frameAnnotations)
            .filter(k => k.startsWith(`${anim}:::`) && frameAnnotations[k]?.length > 0)
            .length;
        return acc;
    }, {});

    const handleSpineError = useCallback((error: string) => {
        setLoadError(error);
        setLoading(false);
    }, []);

    useEffect(() => {
        const el = canvasAreaRef.current;
        if (!el) return;
        const ro = new ResizeObserver(() => {
            const r = el.getBoundingClientRect();
            setCanvasSize({ w: Math.floor(r.width), h: Math.floor(r.height) });
        });
        ro.observe(el);
        return () => ro.disconnect();
    }, [spineFiles]);

    const speeds = [0.25, 0.5, 1, 2];

    const annotationTools: { tool: AnnotationToolType; icon: typeof MousePointer; label: string }[] = [
        { tool: 'select', icon: MousePointer, label: 'Select (V)' },
        { tool: 'pen', icon: Pencil, label: 'Draw (B)' },
        { tool: 'rectangle', icon: Square, label: 'Rectangle (R)' },
        { tool: 'circle', icon: Circle, label: 'Circle (C)' },
        { tool: 'arrow', icon: ArrowUp, label: 'Arrow (A)' },
        { tool: 'text', icon: Type, label: 'Text (T)' },
        { tool: 'pin', icon: MapPin, label: 'Pin (P)' },
    ];

    const zoomPercent = camera ? Math.round((1 / camera.zoom) * 100) : 100;

    // Upload screen
    if (!spineFiles) {
        return (
            <div className="app-viewer" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <div
                    className={`upload-zone ${dragOver ? 'drag-over' : ''}`}
                    style={{ maxWidth: 480 }}
                    onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                >
                    <FolderOpen size={48} />
                    <p className="upload-text-primary">
                        {loading ? 'Loading Spine asset...' : 'Drop Spine folder here'}
                    </p>
                    <p>or click to select a folder</p>
                    <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
                        Supported: .json / .skel / .skel.bytes + .atlas / .atlas.txt + .png
                    </p>
                    <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
                        Supports Spine 4.2 and 3.8
                    </p>
                    {loadError && (
                        <p style={{ color: 'var(--color-danger)', fontSize: 'var(--text-sm)', marginTop: 'var(--space-sm)' }}>
                            {loadError}
                        </p>
                    )}
                    <input
                        ref={fileInputRef}
                        type="file"
                        {...({ webkitdirectory: 'true', directory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
                        style={{ display: 'none' }}
                        onChange={(e) => {
                            if (e.target.files && e.target.files.length > 0) {
                                handleFileUpload(e.target.files);
                            }
                        }}
                    />
                    {loading && <div className="spinner" style={{ width: 32, height: 32 }} />}
                </div>
            </div>
        );
    }

    const progress = totalFrames > 0 ? (currentFrame / totalFrames) * 100 : 0;

    return (
        <>
            {/* Animation & Skin List Panel (Left Side) */}
            {showAnimList && animations.length > 1 && (
                <div className="ss-anim-list-panel">
                    <div className="ss-anim-list-header">
                        <Film size={13} />
                        <span>Animations</span>
                        <span className="ss-anim-list-count">{animations.length}</span>
                    </div>
                    <div className="ss-anim-list-body">
                        {animations.map(anim => (
                            <button
                                key={anim}
                                className={`ss-anim-list-item ${anim === currentAnimation ? 'active' : ''}`}
                                onClick={() => handleAnimationSwitch(anim)}
                                title={anim}
                            >
                                <Play size={10} className="ss-anim-list-icon" />
                                <span className="ss-anim-list-name">{anim}</span>
                                {animAnnotationCounts[anim] > 0 && (
                                    <span className="ss-anim-list-badge">{animAnnotationCounts[anim]}</span>
                                )}
                            </button>
                        ))}
                    </div>

                    {/* Skin selector */}
                    {skins.length > 1 && (
                        <>
                            <div className="ss-anim-list-header" style={{ borderTop: '1px solid var(--color-border)' }}>
                                <Layers size={13} />
                                <span>Skins</span>
                                <span className="ss-anim-list-count">{skins.length}</span>
                            </div>
                            <div className="ss-anim-list-body">
                                {skins.map(skin => (
                                    <button
                                        key={skin}
                                        className={`ss-anim-list-item ${skin === currentSkin ? 'active' : ''}`}
                                        onClick={() => setCurrentSkin(skin)}
                                        title={skin}
                                    >
                                        <span className="ss-anim-list-name">{skin}</span>
                                    </button>
                                ))}
                            </div>
                        </>
                    )}
                </div>
            )}

            {/* Main Viewer Area */}
            <div className="app-viewer">

                {/* ===== SS Header Bar ===== */}
                <div className="ss-header">
                    <div className="ss-header-tab">
                        <Film size={14} />
                        <span>{assetName}</span>
                    </div>

                    <div className="ss-zoom-display">
                        <Search size={10} />
                        Zoom {zoomPercent}%
                    </div>

                    {/* Navigation arrows */}
                    <div className="ss-nav-arrows">
                        <button title="Previous item"><ChevronLeft size={14} /></button>
                        <button title="Next item"><ChevronRight size={14} /></button>
                    </div>

                    <div style={{ flex: 1 }} />

                    <button
                        className={`ss-tool-btn ${showNotes ? 'active' : ''}`}
                        onClick={() => setShowNotes(!showNotes)}
                        title="Toggle Notes Panel"
                    >
                        <MessageSquare size={14} />
                    </button>
                </div>

                {/* ===== SS Toolbar ===== */}
                <div className="ss-toolbar">
                    <div className="ss-toolbar-group">
                        {annotationTools.map(({ tool, icon: Icon, label }) => (
                            <button
                                key={tool}
                                className={`ss-tool-btn ${activeTool === tool ? 'active' : ''}`}
                                onClick={() => setActiveTool(tool)}
                                title={label}
                            >
                                <Icon size={16} />
                            </button>
                        ))}
                    </div>

                    <div className="ss-toolbar-divider" />

                    {/* Color Palette */}
                    <ColorPalette
                        activeColor={annotationColor}
                        onColorChange={setAnnotationColor}
                    />

                    <div className="ss-toolbar-divider" />

                    {/* Copy Frame + Reset View */}
                    <button
                        className="ss-tool-btn"
                        onClick={copyFrameToClipboard}
                        title="Copy Frame to Clipboard (Ctrl+C)"
                    >
                        <Copy size={16} />
                    </button>

                    <button
                        className="ss-tool-btn"
                        onClick={() => spineRef.current?.resetView()}
                        title="Reset View (fit to screen)"
                    >
                        <Maximize2 size={16} />
                    </button>

                    <div style={{ flex: 1 }} />

                    <span style={{ fontSize: '10px', color: 'var(--color-text-muted)', lineHeight: 1.2, opacity: 0.5 }}>
                        Ctrl+C: Copy Frame · Scroll: Zoom · Right-drag: Pan
                    </span>
                </div>

                {/* ===== Canvas Area ===== */}
                <div className={showGrid ? 'ss-canvas-grid' : ''} style={{
                    flex: 1, overflow: 'hidden', display: 'flex',
                    alignItems: 'center', justifyContent: 'center',
                    background: 'var(--color-bg-canvas)',
                    position: 'relative',
                }}>
                    {/* Toast notification */}
                    {toast && (
                        <div className={`ss-toast ss-toast-${toast.type}`}>
                            {toast.type === 'success' ? <Copy size={14} /> : null}
                            {toast.message}
                        </div>
                    )}
                    {loadError && (
                        <div style={{
                            position: 'absolute', top: 'var(--space-md)', left: '50%', transform: 'translateX(-50%)',
                            background: 'var(--color-danger-subtle)', color: 'var(--color-danger)',
                            padding: 'var(--space-sm) var(--space-md)', borderRadius: 'var(--radius-md)',
                            fontSize: 'var(--text-sm)', zIndex: 10,
                        }}>
                            {loadError}
                        </div>
                    )}

                    <div ref={canvasAreaRef} style={{ position: 'relative', width: '100%', height: '100%' }}>
                        <SpineViewer
                            ref={spineRef}
                            skeletonFile={spineFiles.skeleton}
                            atlasFile={spineFiles.atlas}
                            textureFile={spineFiles.texture}
                            isPlaying={isPlaying}
                            speed={speed}
                            currentAnimation={currentAnimation}
                            currentSkin={currentSkin}
                            onLoaded={handleSpineLoaded}
                            onFrameUpdate={handleFrameUpdate}
                            onError={handleSpineError}
                            onCameraChange={(cam) => {
                                cameraRef.current = cam;
                                setCamera(prev => {
                                    if (!prev || Math.abs(prev.x - cam.x) > 0.01 ||
                                        Math.abs(prev.y - cam.y) > 0.01 ||
                                        Math.abs(prev.zoom - cam.zoom) > 0.0001 ||
                                        prev.viewW !== cam.viewW || prev.viewH !== cam.viewH) {
                                        return cam;
                                    }
                                    return prev;
                                });
                            }}
                        />

                        <AnnotationOverlay
                            width={canvasSize.w}
                            height={canvasSize.h}
                            activeTool={activeTool}
                            annotations={currentAnnotations}
                            onAnnotationsChange={handleAnnotationsChange}
                            camera={camera}
                            color={annotationColor}
                        />
                    </div>
                </div>

                {/* ===== SS Timeline (SyncSketch-style bottom panel) ===== */}
                <div className="ss-timeline-container">
                    {/* Row 1: Scrubber / Timeline Track */}
                    <div className="ss-timeline-scrubber-row">
                        {/* Frame number label */}
                        <div className="ss-timeline-frame-label">
                            {timelineHoverFrame !== null ? timelineHoverFrame : currentFrame}
                        </div>

                        <div
                            ref={trackAreaRef}
                            className="ss-timeline-track-area"
                            onMouseDown={(e) => {
                                // Start drag scrubbing
                                e.preventDefault();
                                isDraggingTimeline.current = true;
                                wasPlayingBeforeScrub.current = isPlaying;
                                setIsPlaying(false);

                                const rect = e.currentTarget.getBoundingClientRect();
                                const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                                const frame = Math.round(pct * totalFrames);
                                spineRef.current?.goToFrame(frame);
                                setCurrentFrame(frame);
                            }}
                            onMouseMove={(e) => {
                                const rect = e.currentTarget.getBoundingClientRect();
                                const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                                const hoverF = Math.round(pct * totalFrames);
                                setTimelineHoverFrame(hoverF);
                                setTimelineHoverX(e.clientX - rect.left);
                            }}
                            onMouseLeave={() => {
                                if (!isDraggingTimeline.current) {
                                    setTimelineHoverFrame(null);
                                }
                            }}
                        >
                            <div className="ss-timeline-track">
                                {/* Progress fill */}
                                <div className="ss-timeline-progress" style={{ width: `${progress}%` }}>
                                    <div className="ss-timeline-playhead" />
                                </div>

                                {/* Annotation markers as blocks */}
                                {annotatedFrames.map(f => (
                                    <div
                                        key={f}
                                        className="ss-timeline-marker"
                                        style={{ left: `${totalFrames > 0 ? (f / totalFrames) * 100 : 0}%` }}
                                        title={`Frame ${f} — annotations`}
                                    />
                                ))}
                            </div>

                            {/* Hover tooltip */}
                            {timelineHoverFrame !== null && (
                                <div
                                    className="ss-timeline-tooltip"
                                    style={{ left: `${timelineHoverX}px` }}
                                >
                                    F{timelineHoverFrame}
                                </div>
                            )}
                        </div>

                        {/* Annotation count badge */}
                        {annotatedFrames.length > 0 && (
                            <div className="ss-timeline-ann-count">
                                {annotatedFrames.length}
                            </div>
                        )}
                    </div>

                    {/* Row 2: Controls toolbar */}
                    <div className="ss-timeline-controls">
                        {/* LEFT group: play + frame nav + frame count */}
                        <div className="ss-ctrl-group">
                            <button
                                className="ss-ctrl-btn ss-play-btn"
                                onClick={() => setIsPlaying(!isPlaying)}
                                title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
                            >
                                {isPlaying ? <Pause size={14} /> : <Play size={14} />}
                            </button>

                            <button className="ss-ctrl-btn" onClick={() => jumpToFrame(0)} title="First Frame (Home)">
                                <ChevronsLeft size={12} />
                            </button>
                            <button className="ss-ctrl-btn" onClick={() => stepFrame(-1)} title="Prev Frame (←)">
                                <SkipBack size={12} />
                            </button>
                            <button className="ss-ctrl-btn" onClick={() => stepFrame(1)} title="Next Frame (→)">
                                <SkipForward size={12} />
                            </button>
                            <button className="ss-ctrl-btn" onClick={() => jumpToFrame(totalFrames)} title="Last Frame (End)">
                                <ChevronsRight size={12} />
                            </button>

                            {/* Frame counter */}
                            <div className="ss-frame-badge">
                                {isEditingFrame ? (
                                    <input
                                        className="ss-frame-input"
                                        type="number"
                                        min={0}
                                        max={totalFrames}
                                        value={frameInputValue}
                                        autoFocus
                                        onChange={(e) => setFrameInputValue(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                jumpToFrame(parseInt(frameInputValue) || 0);
                                                setIsEditingFrame(false);
                                            } else if (e.key === 'Escape') {
                                                setIsEditingFrame(false);
                                            }
                                        }}
                                        onBlur={() => {
                                            jumpToFrame(parseInt(frameInputValue) || 0);
                                            setIsEditingFrame(false);
                                        }}
                                    />
                                ) : (
                                    <span
                                        className="ss-frame-number"
                                        onClick={() => {
                                            setFrameInputValue(String(currentFrame));
                                            setIsEditingFrame(true);
                                        }}
                                        title="Click to jump to frame"
                                    >
                                        {currentFrame}
                                    </span>
                                )}
                                <span className="ss-frame-total">/ {totalFrames}</span>
                            </div>

                            {/* Speed selector */}
                            <div className="ss-speed-selector">
                                {speeds.map(s => (
                                    <button
                                        key={s}
                                        className={`ss-speed-option ${speed === s ? 'active' : ''}`}
                                        onClick={() => setSpeed(s)}
                                    >
                                        {s}x
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* CENTER-LEFT: Clipboard / edit tools */}
                        <div className="ss-ctrl-group ss-ctrl-center">
                            <button className="ss-ctrl-btn" title="Cut"><Scissors size={13} /></button>
                            <button className="ss-ctrl-btn" title="Copy"><Copy size={13} /></button>
                            <button className="ss-ctrl-btn" title="Paste"><ClipboardPaste size={13} /></button>
                            <button className="ss-ctrl-btn" title="Delete"><Trash2 size={13} /></button>
                        </div>

                        {/* CENTER-RIGHT: View tools */}
                        <div className="ss-ctrl-group ss-ctrl-center">
                            <button className="ss-ctrl-btn" title="Toggle Annotations Visibility"><Eye size={13} /></button>
                            <button className="ss-ctrl-btn" title="Flip Horizontal"><FlipHorizontal2 size={13} /></button>
                            <button
                                className={`ss-ctrl-btn ${showGrid ? 'active' : ''}`}
                                onClick={() => setShowGrid(g => !g)}
                                title="Toggle Grid (G)"
                            >
                                <Grid3x3 size={13} />
                            </button>
                            <button className="ss-ctrl-btn" title="Onion Skin"><Layers size={13} /></button>
                            <button
                                className="ss-ctrl-btn"
                                onClick={() => spineRef.current?.resetView()}
                                title="Reset View (fit)"
                            >
                                <Maximize2 size={13} />
                            </button>
                        </div>

                        {/* RIGHT: Settings + help */}
                        <div className="ss-ctrl-group ss-ctrl-right">
                            <button className="ss-ctrl-btn" title="Zoom"><Search size={13} /></button>
                            <button className="ss-ctrl-btn" title="Settings"><Settings size={13} /></button>
                            <button className="ss-ctrl-btn" title="Help"><HelpCircle size={13} /></button>
                        </div>
                    </div>
                </div>
            </div>

            {/* ===== Notes Panel (Right) ===== */}
            {showNotes && (
                <FeedbackPanel
                    reviewType="animation"
                    frameNumber={currentFrame}
                    onClose={() => setShowNotes(false)}
                />
            )}
        </>
    );
}
