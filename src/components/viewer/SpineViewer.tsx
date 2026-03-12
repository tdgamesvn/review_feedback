import { useRef, useEffect, useCallback, forwardRef, useImperativeHandle } from 'react';
import * as spine from '@esotericsoftware/spine-webgl';

export interface SpineViewerHandle {
    getCurrentFrame: () => number;
    setAnimation: (name: string) => void;
    getAnimationNames: () => string[];
    captureFrame: () => string | null;
    setSpeed: (speed: number) => void;
    play: () => void;
    pause: () => void;
    goToFrame: (frame: number) => void;
    resetView: () => void;
}

interface SpineViewerProps {
    skeletonFile: File;
    atlasFile: File;
    textureFile: File;
    onLoaded?: (info: { animations: string[]; skins: string[]; fps: number; duration: number }) => void;
    onFrameUpdate?: (frame: number, totalFrames: number) => void;
    onCameraChange?: (cam: { x: number; y: number; zoom: number; viewW: number; viewH: number }) => void;
    onError?: (error: string) => void;
    isPlaying?: boolean;
    speed?: number;
    currentAnimation?: string;
    currentSkin?: string;
}

const SpineViewer = forwardRef<SpineViewerHandle, SpineViewerProps>(({
    skeletonFile,
    atlasFile,
    textureFile,
    onLoaded,
    onFrameUpdate,
    onCameraChange,
    onError,
    isPlaying = true,
    speed = 1,
    currentAnimation,
    currentSkin,
}, ref) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const glRef = useRef<WebGLRenderingContext | null>(null);
    const rendererRef = useRef<spine.SceneRenderer | null>(null);
    const skeletonRef = useRef<spine.Skeleton | null>(null);
    const stateRef = useRef<spine.AnimationState | null>(null);
    const animRef = useRef<string[]>([]);
    const rafRef = useRef<number>(0);
    const lastTimeRef = useRef<number>(0);
    const frameRef = useRef<number>(0);
    const totalFramesRef = useRef<number>(0);
    const isPlayingRef = useRef(isPlaying);
    const speedRef = useRef(speed);
    const loadedRef = useRef(false);
    const lastReportedFrameRef = useRef(-1);

    // Camera panning state
    const isPanningRef = useRef(false);
    const panStartRef = useRef({ x: 0, y: 0 });
    const camStartRef = useRef({ x: 0, y: 0 });

    // Store initial camera for resetView
    const initialCamRef = useRef({ x: 0, y: 0, zoom: 1 });

    isPlayingRef.current = isPlaying;
    speedRef.current = speed;

    const cleanup = useCallback(() => {
        if (rafRef.current) {
            cancelAnimationFrame(rafRef.current);
            rafRef.current = 0;
        }
        rendererRef.current?.dispose();
        rendererRef.current = null;
        skeletonRef.current = null;
        stateRef.current = null;
        glRef.current = null;
        loadedRef.current = false;
    }, []);

    /** Fit camera to current skeleton bounds */
    const fitCameraToBounds = useCallback(() => {
        const skeleton = skeletonRef.current;
        const renderer = rendererRef.current;
        const canvas = canvasRef.current;
        if (!skeleton || !renderer || !canvas) return;

        const offset = new spine.Vector2();
        const size = new spine.Vector2();
        skeleton.getBounds(offset, size);

        if (size.x <= 0 || size.y <= 0) return;

        const w = canvas.width;
        const h = canvas.height;

        const centerX = offset.x + size.x / 2;
        const centerY = offset.y + size.y / 2;
        renderer.camera.position.x = centerX;
        renderer.camera.position.y = centerY;

        // Zoom to fit with generous padding
        const padding = 1.4;
        const zoomX = (size.x * padding) / w;
        const zoomY = (size.y * padding) / h;
        renderer.camera.zoom = Math.max(zoomX, zoomY, 0.001);
        renderer.camera.viewportWidth = w;
        renderer.camera.viewportHeight = h;
        renderer.camera.update();

        // Store for resetView
        initialCamRef.current = {
            x: centerX,
            y: centerY,
            zoom: renderer.camera.zoom,
        };
    }, []);

    useImperativeHandle(ref, () => ({
        getCurrentFrame: () => frameRef.current,
        setAnimation: (name: string) => {
            if (stateRef.current) {
                stateRef.current.setAnimation(0, name, true);
                frameRef.current = 0;
            }
        },
        getAnimationNames: () => animRef.current,
        captureFrame: () => {
            const canvas = canvasRef.current;
            if (!canvas) return null;
            return canvas.toDataURL('image/png');
        },
        setSpeed: (s: number) => { speedRef.current = s; },
        play: () => { isPlayingRef.current = true; },
        pause: () => { isPlayingRef.current = false; },
        goToFrame: (frame: number) => {
            const state = stateRef.current;
            const skeleton = skeletonRef.current;
            if (!state || !skeleton) return;
            const track = state.getCurrent(0);
            if (track) {
                const fps = 30;
                track.trackTime = frame / fps;
                frameRef.current = frame;
                state.apply(skeleton);
                // Use Physics.pose for stable frame stepping (no physics jitter)
                skeleton.updateWorldTransform(spine.Physics.pose);
                // Report immediately when manually stepping
                lastReportedFrameRef.current = frame;
                onFrameUpdate?.(frame, totalFramesRef.current);
            }
        },
        resetView: () => {
            const renderer = rendererRef.current;
            if (!renderer) return;
            renderer.camera.position.x = initialCamRef.current.x;
            renderer.camera.position.y = initialCamRef.current.y;
            renderer.camera.zoom = initialCamRef.current.zoom;
            renderer.camera.update();
        },
    }), []);

    // === Mouse wheel zoom ===
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const handleWheel = (e: WheelEvent) => {
            e.preventDefault();
            const renderer = rendererRef.current;
            if (!renderer || !loadedRef.current) return;

            const zoomFactor = e.deltaY > 0 ? 1.1 : 0.9;
            renderer.camera.zoom = Math.max(0.001, renderer.camera.zoom * zoomFactor);
            renderer.camera.update();
        };

        canvas.addEventListener('wheel', handleWheel, { passive: false });
        return () => canvas.removeEventListener('wheel', handleWheel);
    }, []);

    // === Middle-click / right-click / Alt+left-click drag to pan ===
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const handleMouseDown = (e: MouseEvent) => {
            if (e.button === 1 || e.button === 2 || (e.button === 0 && e.altKey)) {
                e.preventDefault();
                isPanningRef.current = true;
                panStartRef.current = { x: e.clientX, y: e.clientY };
                const renderer = rendererRef.current;
                if (renderer) {
                    camStartRef.current = {
                        x: renderer.camera.position.x,
                        y: renderer.camera.position.y,
                    };
                }
                canvas.style.cursor = 'grabbing';
            }
        };

        const handleMouseMove = (e: MouseEvent) => {
            if (!isPanningRef.current) return;
            const renderer = rendererRef.current;
            if (!renderer) return;

            const dx = e.clientX - panStartRef.current.x;
            const dy = e.clientY - panStartRef.current.y;

            renderer.camera.position.x = camStartRef.current.x - dx * renderer.camera.zoom;
            renderer.camera.position.y = camStartRef.current.y + dy * renderer.camera.zoom;
            renderer.camera.update();
        };

        const handleMouseUp = () => {
            if (isPanningRef.current) {
                isPanningRef.current = false;
                canvas.style.cursor = '';
            }
        };

        const handleContextMenu = (e: MouseEvent) => {
            e.preventDefault();
        };

        canvas.addEventListener('mousedown', handleMouseDown);
        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);
        canvas.addEventListener('contextmenu', handleContextMenu);

        return () => {
            canvas.removeEventListener('mousedown', handleMouseDown);
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
            canvas.removeEventListener('contextmenu', handleContextMenu);
        };
    }, []);

    // === Load Spine ===
    useEffect(() => {
        if (!canvasRef.current || !containerRef.current) return;

        const loadSpine = async () => {
            try {
                const canvas = canvasRef.current!;
                const container = containerRef.current!;

                // Size canvas to fill container
                const rect = container.getBoundingClientRect();
                const w = Math.floor(rect.width) || 800;
                const h = Math.floor(rect.height) || 600;
                canvas.width = w;
                canvas.height = h;

                const gl = canvas.getContext('webgl', {
                    alpha: true,
                    premultipliedAlpha: true,
                    preserveDrawingBuffer: true,
                }) as WebGLRenderingContext;
                if (!gl) {
                    onError?.('WebGL not supported');
                    return;
                }
                glRef.current = gl;

                // Read files
                const isJson = skeletonFile.name.toLowerCase().endsWith('.json');
                const [skeletonData, atlasText] = await Promise.all([
                    isJson ? skeletonFile.text() : skeletonFile.arrayBuffer(),
                    atlasFile.text(),
                ]);

                // Create texture
                const textureImg = new Image();
                textureImg.src = URL.createObjectURL(textureFile);
                await new Promise<void>((resolve, reject) => {
                    textureImg.onload = () => resolve();
                    textureImg.onerror = () => reject(new Error('Failed to load texture'));
                });

                const glTexture = new spine.GLTexture(gl, textureImg);
                const atlas = new spine.TextureAtlas(atlasText);

                for (let i = 0; i < atlas.pages.length; i++) {
                    atlas.pages[i].setTexture(glTexture);
                }

                // Parse skeleton
                let skeletonDataParsed: spine.SkeletonData;
                if (typeof skeletonData === 'string') {
                    const json = new spine.SkeletonJson(new spine.AtlasAttachmentLoader(atlas));
                    json.scale = 1;
                    skeletonDataParsed = json.readSkeletonData(skeletonData);
                } else {
                    const binary = new spine.SkeletonBinary(new spine.AtlasAttachmentLoader(atlas));
                    binary.scale = 1;
                    skeletonDataParsed = binary.readSkeletonData(new Uint8Array(skeletonData));
                }

                // Get animation and skin names
                const animations = skeletonDataParsed.animations.map(a => a.name);
                animRef.current = animations;
                const skins = skeletonDataParsed.skins.map(s => s.name);

                // Create skeleton
                const skeleton = new spine.Skeleton(skeletonDataParsed);

                // Apply skin
                const initialSkin = currentSkin && skins.includes(currentSkin)
                    ? currentSkin : skins[0];
                if (initialSkin) {
                    const skinObj = skeletonDataParsed.findSkin(initialSkin);
                    if (skinObj) skeleton.setSkin(skinObj);
                }
                skeleton.setSlotsToSetupPose();
                skeleton.setToSetupPose();
                skeletonRef.current = skeleton;

                // Animation state
                const stateData = new spine.AnimationStateData(skeletonDataParsed);
                stateData.defaultMix = 0.2;
                const state = new spine.AnimationState(stateData);
                stateRef.current = state;

                // Set initial animation
                const initialAnim = currentAnimation && animations.includes(currentAnimation)
                    ? currentAnimation : animations[0];
                if (initialAnim) {
                    state.setAnimation(0, initialAnim, true);
                }

                // Warm up one frame for bounds
                state.update(0);
                state.apply(skeleton);
                // Use Physics.reset on first frame to initialize physics constraints
                skeleton.update(0);
                skeleton.updateWorldTransform(spine.Physics.reset);

                // Create renderer
                const renderer = new spine.SceneRenderer(canvas, gl);
                rendererRef.current = renderer;
                loadedRef.current = true;

                // Fit camera
                fitCameraToBounds();

                // Total frames
                const fps = 30;
                const firstAnimDuration = animations.length > 0
                    ? skeletonDataParsed.findAnimation(initialAnim || animations[0])?.duration || 1
                    : 1;
                totalFramesRef.current = Math.ceil(firstAnimDuration * fps);

                onLoaded?.({ animations, skins, fps, duration: firstAnimDuration });

                // ========== RENDER LOOP ==========
                lastTimeRef.current = performance.now();
                const renderLoop = (now: number) => {
                    if (!loadedRef.current) return;

                    let delta = (now - lastTimeRef.current) / 1000;
                    lastTimeRef.current = now;

                    // Clamp delta to avoid physics explosion when tab inactive
                    delta = Math.min(delta, 1 / 15);

                    if (stateRef.current && skeletonRef.current) {
                        if (isPlayingRef.current) {
                            // 1. Advance animation
                            stateRef.current.update(delta * speedRef.current);
                        }

                        // 2. Apply animation to skeleton
                        stateRef.current.apply(skeletonRef.current);

                        // 3. CRITICAL: Advance skeleton time for physics
                        //    skeleton.update(delta) sets skeleton.time which drives
                        //    PhysicsConstraint simulation in Spine 4.2
                        skeletonRef.current.update(delta * speedRef.current);

                        // 4. Update world transforms WITH physics
                        skeletonRef.current.updateWorldTransform(spine.Physics.update);

                        // Update frame counter — only report when frame actually changes
                        const track = stateRef.current.getCurrent(0);
                        if (track) {
                            const newFrame = Math.floor(track.trackTime * fps) % totalFramesRef.current;
                            if (newFrame !== lastReportedFrameRef.current) {
                                frameRef.current = newFrame;
                                lastReportedFrameRef.current = newFrame;
                                onFrameUpdate?.(newFrame, totalFramesRef.current);
                            }
                        }
                    }

                    if (rendererRef.current && skeletonRef.current && glRef.current) {
                        const glCtx = glRef.current;
                        glCtx.viewport(0, 0, canvas.width, canvas.height);
                        glCtx.clearColor(0, 0, 0, 0);
                        glCtx.clear(glCtx.COLOR_BUFFER_BIT);

                        rendererRef.current.camera.update();
                        rendererRef.current.begin();
                        rendererRef.current.drawSkeleton(skeletonRef.current, true);
                        rendererRef.current.end();

                        // Report camera state for annotation overlay sync
                        const cam = rendererRef.current.camera;
                        onCameraChange?.({
                            x: cam.position.x,
                            y: cam.position.y,
                            zoom: cam.zoom,
                            viewW: canvas.width,
                            viewH: canvas.height,
                        });
                    }

                    rafRef.current = requestAnimationFrame(renderLoop);
                };

                rafRef.current = requestAnimationFrame(renderLoop);
            } catch (err: any) {
                console.error('Spine load error:', err);
                onError?.(err.message || 'Failed to load Spine asset');
            }
        };

        loadSpine();
        return cleanup;
    }, [skeletonFile, atlasFile, textureFile, cleanup, onLoaded, onFrameUpdate, onError, fitCameraToBounds]);

    // === Resize canvas when container resizes ===
    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        const observer = new ResizeObserver(() => {
            const canvas = canvasRef.current;
            const renderer = rendererRef.current;
            if (!canvas || !renderer || !loadedRef.current) return;

            const rect = container.getBoundingClientRect();
            const w = Math.floor(rect.width);
            const h = Math.floor(rect.height);
            if (w > 0 && h > 0 && (canvas.width !== w || canvas.height !== h)) {
                canvas.width = w;
                canvas.height = h;
                renderer.camera.viewportWidth = w;
                renderer.camera.viewportHeight = h;
                renderer.camera.update();
            }
        });

        observer.observe(container);
        return () => observer.disconnect();
    }, []);

    // Handle animation changes
    useEffect(() => {
        if (currentAnimation && stateRef.current && loadedRef.current) {
            stateRef.current.setAnimation(0, currentAnimation, true);
            frameRef.current = 0;
        }
    }, [currentAnimation]);

    // Handle skin changes
    useEffect(() => {
        const skeleton = skeletonRef.current;
        if (!skeleton || !currentSkin || !loadedRef.current) return;
        const skinObj = skeleton.data.findSkin(currentSkin);
        if (skinObj) {
            skeleton.setSkin(skinObj);
            skeleton.setSlotsToSetupPose();
            skeleton.update(0);
            skeleton.updateWorldTransform(spine.Physics.reset);
            fitCameraToBounds();
        }
    }, [currentSkin, fitCameraToBounds]);

    return (
        <div
            ref={containerRef}
            style={{
                width: '100%',
                height: '100%',
                position: 'absolute',
                top: 0,
                left: 0,
            }}
        >
            <canvas
                ref={canvasRef}
                style={{
                    display: 'block',
                    width: '100%',
                    height: '100%',
                }}
            />
        </div>
    );
});

SpineViewer.displayName = 'SpineViewer';
export default SpineViewer;
