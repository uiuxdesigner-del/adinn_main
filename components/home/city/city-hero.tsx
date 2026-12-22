"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader, GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { createThreeBase } from "./lib/threeSetup";
import { cameraTargets } from "./lib/cameraTargets";
import { fitBoxToRegion, getViewRegion } from "./lib/fitCamera";
import {
  createCameraRig,
  createFlyState,
  updateFlyAnimation,
  startFlyToTarget,
} from "./lib/cameraTransitions";
import { showBuildingInfoPanel } from "./lib/buildingInfoPanel";
import {
  createIntroState,
  createIntroRig,
  updateIntroAnimation,
} from "./lib/introCamera";

type BuildingScreen =
  | "roadshow"
  | "wallPainting"
  | "digitalMarketing"
  | "fixtures"
  | "event"
  | "adinnHQ"
  | "mediaAds"
  | "sinageSide";

export default function Hero() {
  const mountRef = useRef<HTMLDivElement>(null);
  const loaderRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    let currentScreen: "main" | BuildingScreen | "info" = "main";
    if (!mountRef.current) return;

    const { scene, camera, renderer, controls } = createThreeBase(
      mountRef.current,
    );

    let mouseMovedAfterIntro = false;
    let targetAzimuth = 0;
    let targetPolar = 0;
    let returnToken = 0; // invalidates the delayed "return finished" callback when a new move starts

    // OrbitControls keeps damped rotate/pan momentum (_sphericalDelta/_panOffset) between
    // updates. Programmatic moves disable controls without draining it, so the leftover was
    // applied in one jump at the next controls.update() (start of Back and right after return).
    function stopControlsMomentum() {
      const c = controls as unknown as {
        _sphericalDelta?: THREE.Spherical;
        _panOffset?: THREE.Vector3;
        _scale?: number;
      };
      c._sphericalDelta?.set(0, 0, 0);
      c._panOffset?.set(0, 0, 0);
      if (c._scale !== undefined) c._scale = 1;
    }
    let steerAzimuth = NaN; // NaN = re-read from controls next time steering runs
    let steerPolar = NaN;
    let isDisposed = false;
    let isReturningToMain = false;
    let introCanStart = false;
    const ENABLE_INTRO = true;
    // true = open building 2nd screen after camera fly; false = stay in city + show info panel
    const SECOND_SCREEN = false;
    let selectedBuilding: THREE.Object3D | null = null;
    let skipNextControlsUpdate = false;
    let prevMouseX = 0;
    let prevMouseY = 0;
    let mouseDeltaX = 0;
    let mouseDeltaY = 0;

    /* SCENE */
    scene.background = new THREE.Color(0xa0d8f0);

    let isUserControllingCamera = false;
    let activeDestination: BuildingScreen | "backToMain" | "info" | null =
      null;
    /* CAMERA */
    const endCameraPosition = new THREE.Vector3(
      -28.349296,
      14.187888,
      36.354076,
    );

    const endTarget = new THREE.Vector3(0.548582, 0.0, -1.804985);

    const startCameraPosition = new THREE.Vector3(
      -6.154139265092018,
      11.340652744420645,
      6.6360819245299645,
    );

    const startTarget = new THREE.Vector3(
      8.42669997773453,
      0,
      -11.184943816702475,
    );

    // visible intro should start from a later point
    const introVisibleStartCameraPosition = new THREE.Vector3(
      -12.5,
      12.6,
      14.5,
    );

    const introVisibleStartTarget = new THREE.Vector3(5.8, 0, -8.8);

    const cameraRig = createCameraRig(
      introVisibleStartCameraPosition,
      introVisibleStartTarget,
    );

    const introState = createIntroState({
      startCameraPosition: introVisibleStartCameraPosition,
      endCameraPosition,
      startTarget: introVisibleStartTarget,
      endTarget,
      duration: 6,
    });

    const introRig = createIntroRig(
      introVisibleStartCameraPosition,
      introVisibleStartTarget,
    );

    /* RENDERER */
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);

    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    mountRef.current?.appendChild(renderer.domElement);

    /* CONTROLS */
    camera.position.copy(introVisibleStartCameraPosition);
    controls.target.copy(introVisibleStartTarget);

    cameraRig.position.copy(introVisibleStartCameraPosition);
    cameraRig.target.copy(introVisibleStartTarget);

    introRig.position.copy(introVisibleStartCameraPosition);
    introRig.target.copy(introVisibleStartTarget);

    camera.position.copy(introRig.position);
    controls.target.copy(introRig.target);
    camera.lookAt(introRig.target);

    controls.enabled = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.screenSpacePanning = false;
    controls.minDistance = 1;
    controls.maxDistance = 50;
    controls.enableZoom = true;

    controls.mouseButtons.RIGHT = THREE.MOUSE.ROTATE;
    controls.mouseButtons.LEFT = THREE.MOUSE.PAN;

    controls.minPolarAngle = Math.PI / 2.45; // up
    controls.maxPolarAngle = Math.PI / 2.42; // down

    /* VIDEO TEXTURE */


    // led screens video
    const ledVideo = document.createElement("video");
    ledVideo.src = "/led-video.mp4";
    ledVideo.loop = true;
    ledVideo.muted = true;
    ledVideo.autoplay = true;
    ledVideo.playsInline = true;

    ledVideo.play().catch((err) => { if (err?.name !== "AbortError") console.error("LED video play failed:", err); });

    const ledVideoTexture = new THREE.VideoTexture(ledVideo);
    ledVideoTexture.colorSpace = THREE.SRGBColorSpace;
    ledVideoTexture.flipY = false;
    ledVideoTexture.minFilter = THREE.LinearFilter;
    ledVideoTexture.magFilter = THREE.LinearFilter;
    ledVideoTexture.generateMipmaps = false;
    ledVideoTexture.wrapS = THREE.ClampToEdgeWrapping;
    ledVideoTexture.wrapT = THREE.ClampToEdgeWrapping;

    // signage led board video
    const signageVideo = document.createElement("video");
    signageVideo.src = "/signage_led_video.webm";
    signageVideo.preload = "metadata";
    signageVideo.loop = true;
    signageVideo.muted = true;
    signageVideo.autoplay = true;
    signageVideo.playsInline = true;

    signageVideo.play().catch((err) => { if (err?.name !== "AbortError") console.error("Signage video play failed:", err); });

    const signageVideoTexture = new THREE.VideoTexture(signageVideo);
    signageVideoTexture.colorSpace = THREE.SRGBColorSpace;
    signageVideoTexture.flipY = false;
    signageVideoTexture.minFilter = THREE.LinearFilter;
    signageVideoTexture.magFilter = THREE.LinearFilter;
    signageVideoTexture.generateMipmaps = false;
    signageVideoTexture.wrapS = THREE.ClampToEdgeWrapping;
    signageVideoTexture.wrapT = THREE.ClampToEdgeWrapping;

    

    /* GLB */
    const loader = new GLTFLoader();

    /* DRACO LOADER */
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath("https://www.gstatic.com/draco/v1/decoders/");
    loader.setDRACOLoader(dracoLoader);

    let currentModel: THREE.Object3D | null = null;

    const modelCache: Record<string, THREE.Object3D> = {};
    let mixer: THREE.AnimationMixer | null = null;

    let disposeActiveModule: (() => void) | null = null;
    const buildingGroups: Record<string, THREE.Object3D> = {};
    const hiddenForFocus: THREE.Object3D[] = []; // meshes hidden while one building is focused

    const raycaster = new THREE.Raycaster();
    (raycaster as unknown as { firstHitOnly: boolean }).firstHitOnly = true;

    const mouse = new THREE.Vector2();
    const groundPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(200, 200),
      new THREE.MeshBasicMaterial({ visible: false }),
    );

    groundPlane.rotation.x = -Math.PI / 2;
    groundPlane.position.y = 0;
    scene.add(groundPlane);

    let hoveredBuilding: THREE.Object3D | null = null;

    const HOVER_GREY_COLOR = new THREE.Color("#dadee0");
    const HOVER_GREY_MIX = 0.9; // how far other objects move towards their muted grey
    const HOVER_LIGHT_BLEND = 0.3; // how much of the light grey #dadee0 is mixed into that grey
    const HOVER_EMISSIVE_DIM = 0.55; // how much emissive boards darken when faded
    const HOVER_VIDEO_DIM = 0.45; // how much LED video screens darken when faded (still readable)
    const HOVER_FADE_DURATION = 0.32; // seconds for a full original <-> muted transition
    const HOVER_LEAVE_GRACE = 0.12; // seconds over road/gaps before the whole city restores
    let fadeAnimating = false; // true while any material is between its current and target fade
    let hoverPointerInside = false; // pointer is over the hero canvas
    let hoverLeaveTime = 0; // time spent with no building under the pointer
    const hoverMouse = new THREE.Vector2(); // pointer NDC relative to the canvas (hover only)
    const fadeTarget = new THREE.Color();

    // muted grey that keeps the material's own brightness (red -> mid grey, white stays light)
    function setFadeTarget(src: THREE.Color) {
      const lum = 0.2126 * src.r + 0.7152 * src.g + 0.0722 * src.b;
      return fadeTarget.setRGB(lum, lum, lum).lerp(HOVER_GREY_COLOR, HOVER_LIGHT_BLEND);
    }

    // Textured / emissive-textured boards keep their red because colour tinting cannot
    // desaturate a texture: inject a small desaturate into the shader, driven by one uniform.
    function setupFadeShader(mat: THREE.Material | null) {
      if (!mat || mat.userData.fadeUniform) return;
      const tm = mat as THREE.MeshStandardMaterial;
      if (!(tm.map || tm.emissiveMap)) return;
      const u = { value: 0 };
      mat.userData.fadeUniform = u;
      mat.onBeforeCompile = (shader: THREE.WebGLProgramParametersWithUniforms) => {
        shader.uniforms.uFade = u;
        shader.fragmentShader = shader.fragmentShader
          .replace("void main() {", "uniform float uFade;\nvoid main() {")
          .replace(
            "#include <map_fragment>",
            `#include <map_fragment>
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)) * 0.9 + 0.06), uFade * 0.97);`,
          )
          .replace(
            "#include <emissivemap_fragment>",
            `#include <emissivemap_fragment>
            totalEmissiveRadiance = mix(totalEmissiveRadiance, vec3(dot(totalEmissiveRadiance, vec3(0.2126, 0.7152, 0.0722))), uFade * 0.97);`,
          );
      };
      mat.customProgramCacheKey = () => "adinnFadeDesat";
      mat.needsUpdate = true;
    }

    function ensureFadeData(mesh: THREE.Mesh) {
      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map((mat: any) => {
          const clonedMat = mat.clone();

          if (clonedMat.color && !clonedMat.userData.originalColor) {
            clonedMat.userData.originalColor = clonedMat.color.clone();
          }

          if (clonedMat.emissive && !clonedMat.userData.originalEmissive) {
            clonedMat.userData.originalEmissive = clonedMat.emissive.clone();
          }

          if (clonedMat.userData.fadeMix === undefined) {
            clonedMat.userData.fadeMix = 0;
          }

          if (clonedMat.userData.targetFadeMix === undefined) {
            clonedMat.userData.targetFadeMix = 0;
          }

          setupFadeShader(clonedMat);
          return clonedMat;
        });
      } else {
        const mat: any = mesh.material.clone();

        if (mat.color && !mat.userData.originalColor) {
          mat.userData.originalColor = mat.color.clone();
        }

        if (mat.emissive && !mat.userData.originalEmissive) {
          mat.userData.originalEmissive = mat.emissive.clone();
        }

        if (mat.userData.fadeMix === undefined) {
          mat.userData.fadeMix = 0;
        }

        if (mat.userData.targetFadeMix === undefined) {
          mat.userData.targetFadeMix = 0;
        }

        setupFadeShader(mat);
        mesh.material = mat;
      }
    }

    // fadeMix: 0 = original color, 1 = soft grey
    function setMeshFadeTarget(mesh: THREE.Mesh, target: number) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((mat: any) => {
        if (mat.color && mat.userData.targetFadeMix !== target) {
          mat.userData.targetFadeMix = target;
          fadeAnimating = true;
        }
      });
    }

    // time-based: progress moves linearly at a fixed rate (continuous when the target flips
    // mid-way, so rapid switching never jumps), the applied value is eased with smoothstep.
    // Returns true while still animating.
    function updateMeshFade(mesh: THREE.Mesh, step: number) {
      let animating = false;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((mat: any) => {
        if (!mat.color || !mat.userData.originalColor) return;

        const current = mat.userData.fadeMix ?? 0;
        const target = mat.userData.targetFadeMix ?? 0;
        if (current === target) return;

        const progress =
          target > current ? Math.min(target, current + step) : Math.max(target, current - step);
        if (progress !== target) animating = true;
        mat.userData.fadeMix = progress;
        const next = progress * progress * (3 - 2 * progress); // smoothstep ease in-out

        if (mat.userData.fadeUniform) mat.userData.fadeUniform.value = next;
        mat.color
          .copy(mat.userData.originalColor)
          .lerp(setFadeTarget(mat.userData.originalColor), next * HOVER_GREY_MIX);

        // emissive red text/boards would otherwise stay coloured
        if (mat.emissive && mat.userData.originalEmissive) {
          mat.emissive
            .copy(mat.userData.originalEmissive)
            .lerp(setFadeTarget(mat.userData.originalEmissive), next * HOVER_GREY_MIX)
            // self-lit (emissive) boards: also dim, otherwise they stay bright
            .multiplyScalar(1 - HOVER_EMISSIVE_DIM * next);
        }

        // video screens (unlit material): dim the picture
        if (mat.userData.dimOnFade) mat.color.multiplyScalar(1 - HOVER_VIDEO_DIM * next);
      });
      return animating;
    }

    // every mesh of the city + the building group it belongs to (null = roads, trees, ground...)
    const fadeMeshes: { mesh: THREE.Mesh; owner: string | null }[] = [];

    function storeOriginalMaterial(mesh: THREE.Mesh) {
      ensureFadeData(mesh);

      let p: THREE.Object3D | null = mesh;
      while (p && !p.name.endsWith("_building_grp")) p = p.parent;
      const owner = p ? p.name : null;
      fadeMeshes.push({ mesh, owner });
      meshOwner.set(mesh, owner);
    }

    // cached mesh -> owning *_building_grp (same rule as click), so hover never walks the tree
    const meshOwner = new Map<THREE.Object3D, string | null>();
    let hoveredOwner: string | null = null; // building currently shown in colour by hover

    function highlightOtherBuildings(activeName: string) {
      // everything except the active building fades (other buildings, roads, trees, ground...)
      fadeMeshes.forEach(({ mesh, owner }) => {
        setMeshFadeTarget(mesh, owner !== activeName ? 1 : 0);
      });
    }

    function resetBuildingColors() {
      fadeMeshes.forEach(({ mesh }) => setMeshFadeTarget(mesh, 0));
    }

    const nonClickable = ["hq_back_dummy_building_grp"];
    const isHoverable = (name: string) =>
      name.endsWith("_building_grp") && !nonClickable.includes(name);

    // building group -> 2nd screen (buildings not listed use the info panel)
    const buildingScreens: Record<string, BuildingScreen> = {
      road_show_building_grp: "roadshow",
      wall_painting_building_grp: "wallPainting",
      digital_marketing_building_grp: "digitalMarketing",
      fixtures_building_grp: "fixtures",
      event_building_grp: "event",
      adinn_hq_building_grp: "adinnHQ",
      media_ads_building_grp: "mediaAds",
      sinage_side_building_grp: "sinageSide",
      signage_side_building_grp: "sinageSide", // name used in all_services.glb
    };
    const buildingModels = ["all_services"];

    // controls pan limit: small drag radius around the main view target
    const PAN_LIMIT = 0.5;
    const panOrigin = endTarget.clone();
    const panOffset = new THREE.Vector3();

    function setPanOrigin() {
      panOrigin.copy(controls.target);
    }

    function limitPan() {
      panOffset.subVectors(controls.target, panOrigin);
      if (panOffset.length() <= PAN_LIMIT) return;

      panOffset.setLength(PAN_LIMIT).add(panOrigin).sub(controls.target);
      controls.target.add(panOffset);
      camera.position.add(panOffset);
      // drain the damped pan momentum, else damping pushes out and the clamp pulls back
      // every frame (edge jitter after a drag on empty space)
      (controls as unknown as { _panOffset?: THREE.Vector3 })._panOffset?.set(0, 0, 0);
    }

    /* CAMERA INTRO */
    const flyState = createFlyState(2.35);
    const clock = new THREE.Clock();
    const cameraSpeed = 1.25;
    let animationId: number;
    const floatOffset = new THREE.Vector3();
    const FLOAT_AMPLITUDE = 0.06;
    const FLOAT_FADE = 0.8; // seconds to fade the float in/out
    let floatWeight = 0;

    function animate() {
      if (isDisposed) return;
      animationId = requestAnimationFrame(animate);

      const delta = clock.getDelta();

      // remove last frame's floating offset so controls / fly / restore see the base pose
      camera.position.sub(floatOffset);
      floatOffset.set(0, 0, 0);

      /* CAMERA INTRO ANIMATION */
      if (
        ENABLE_INTRO &&
        currentScreen === "main" &&
        introCanStart &&
        !introState.finished &&
        modelsReady
      ) {
        const introDone = updateIntroAnimation({
          delta,
          cameraSpeed,
          camera,
          controls,
          introState,
          introRig,
        });

        if (introDone) {
          camera.position.copy(introRig.position);
          controls.target.copy(introRig.target);
          camera.lookAt(introRig.target);

          controls.enabled = true;
          controls.minDistance = 1;
          controls.maxDistance = 50;
          controls.minAzimuthAngle = -0.65;
          controls.maxAzimuthAngle = -0.55;

          // intro mudinja odane zoom cut
          controls.enableZoom = false;

          // intro mudinja odane pan origin set pannanum
          setPanOrigin();

          mouse.set(999, 999);
          hoveredBuilding = null;

          targetAzimuth = controls.getAzimuthalAngle();
          targetPolar = controls.getPolarAngle();
          steerAzimuth = NaN;
          steerPolar = NaN;
        }
      }

      if (mixer) mixer.update(delta);

      // only walk the city's materials while a fade is actually in progress
      if (fadeAnimating) {
        const step = Math.min(delta, 0.1) / HOVER_FADE_DURATION;
        let still = false;
        for (let i = 0; i < fadeMeshes.length; i++) {
          if (updateMeshFade(fadeMeshes[i].mesh, step)) still = true;
        }
        fadeAnimating = still;
      }

      if (
        currentScreen === "main" &&
        modelsReady &&
        introState.finished &&
        mouseMovedAfterIntro &&
        !isUserControllingCamera &&
        !flyState.isFlying &&
        !isReturningToMain &&
        activeDestination !== "wallPainting"
      ) {
        const rotationSpeedX = 0.35;
        const rotationSpeedY = 1.2;

        // update target rotation
        targetAzimuth -= mouseDeltaX * rotationSpeedX;
        targetPolar -= mouseDeltaY * rotationSpeedY;

        // clamp limits
        targetAzimuth = THREE.MathUtils.clamp(
          targetAzimuth,
          controls.minAzimuthAngle,
          controls.maxAzimuthAngle,
        );

        targetPolar = THREE.MathUtils.clamp(
          targetPolar,
          controls.minPolarAngle,
          controls.maxPolarAngle,
        );

        // commanded angles (not the damped actual angles): feeding the lagging actual angle
        // back into the lerp while OrbitControls damping is on overshoots and wobbles
        if (Number.isNaN(steerAzimuth)) {
          steerAzimuth = controls.getAzimuthalAngle();
          steerPolar = controls.getPolarAngle();
        }
        const currentAzimuth = steerAzimuth;
        const currentPolar = steerPolar;

        // smooth interpolation
        const smooth = 0.08;

        const newAzimuth = THREE.MathUtils.lerp(
          currentAzimuth,
          targetAzimuth,
          smooth,
        );
        const newPolar = THREE.MathUtils.lerp(
          currentPolar,
          targetPolar,
          smooth,
        );

        controls.rotateLeft(currentAzimuth - newAzimuth);
        controls.rotateUp(currentPolar - newPolar);
        steerAzimuth = newAzimuth;
        steerPolar = newPolar;

        mouseDeltaX = 0;
        mouseDeltaY = 0;
      }

      if (
        !isReturningToMain &&
        (currentScreen === "main" || currentScreen === "adinnHQ") &&
        introState.finished &&
        !flyState.isFlying &&
        (activeDestination !== "wallPainting" || controls.enabled)
      ) {
        if (skipNextControlsUpdate) {
          skipNextControlsUpdate = false;
        } else {
          controls.update();
          if (currentScreen === "main") limitPan();
        }
      }

      /* HOVER DETECTION */
      if (
        currentScreen === "main" &&
        introState.finished &&
        !isUserControllingCamera &&
        !flyState.isFlying &&
        !isReturningToMain
      ) {
        // resolve the hovered *_building_grp with the same ownership rule as click.
        // Hits on non-service groups (metro, curve, dummy HQ back) count as "no building".
        let owner: string | null = null;
        if (hoverPointerInside) {
          raycaster.setFromCamera(hoverMouse, camera);
          const intersects = raycaster.intersectObjects(
            Object.values(buildingGroups),
            true,
          );
          const hit = intersects.length > 0 ? intersects[0].object : null;
          const name = hit ? (meshOwner.get(hit) ?? null) : null;
          if (name && isHoverable(name)) owner = name;
        }

        if (owner) {
          hoverLeaveTime = 0;
          if (owner !== hoveredOwner) {
            hoveredOwner = owner;
            hoveredBuilding = buildingGroups[owner] ?? null;
            highlightOtherBuildings(owner); // previous fades out, new fades in, same frame
          }
        } else if (hoveredOwner) {
          // brief grace over roads / gaps so moving between buildings never flashes the whole city
          hoverLeaveTime += delta;
          if (hoverLeaveTime >= HOVER_LEAVE_GRACE || !hoverPointerInside) {
            hoveredOwner = null;
            hoveredBuilding = null;
            hoverLeaveTime = 0;
            resetBuildingColors();
          }
        }
      } else if (currentScreen !== "main") {
        hoveredOwner = null; // click / info / back own the colours while away from main
      }

      renderer.domElement.style.cursor =
        currentScreen === "main" &&
        hoveredBuilding &&
        isHoverable(hoveredBuilding.name)
          ? "pointer"
          : "";

      /* FLOATING CAMERA */
      // weight eases 0<->1 so the float never switches on/off in one frame. Pressing the mouse
      // (OrbitControls "start") used to drop the offset instantly and re-add it 100 ms after
      // release: a visible snap on every click, on empty space and on buildings alike.
      const floatActive =
        introState.finished &&
        currentScreen === "main" &&
        !flyState.isFlying &&
        !isReturningToMain &&
        activeDestination !== "wallPainting";
      floatWeight = floatActive
        ? Math.min(1, floatWeight + delta / FLOAT_FADE)
        : flyState.isFlying || currentScreen !== "main"
          ? 0 // fly / info own the camera absolutely; offset already folded into the fly start
          : Math.max(0, floatWeight - delta / FLOAT_FADE);
      if (floatWeight > 0) {
        // bounded offset around the base pose (removed again at the start of next frame);
        // the old per-frame "+=" integrated into a phase-dependent drift of ~0.3 units, so
        // home never looked the same twice and it fought OrbitControls damping
        floatOffset.set(
          -Math.cos(clock.elapsedTime * 0.2) * FLOAT_AMPLITUDE * floatWeight,
          Math.sin(clock.elapsedTime * 0.2) * FLOAT_AMPLITUDE * floatWeight,
          0,
        );
        camera.position.add(floatOffset);
      }

      /* CAMERA FLY */
      const finished = updateFlyAnimation({
        delta,
        camera,
        controls,
        rig: cameraRig,
        flyState,
      });

      if (finished) {
        hoveredBuilding = null;

        if (activeDestination === "backToMain") {
          activeDestination = null;
          currentScreen = "main";

          // hard lock exact final main camera state
          camera.position.copy(endCameraPosition);
          controls.target.copy(endTarget);
          camera.lookAt(endTarget);

          cameraRig.position.copy(endCameraPosition);
          cameraRig.target.copy(endTarget);

          // reset all motion leftovers
          hoveredBuilding = null;
          mouseMovedAfterIntro = false;
          mouseDeltaX = 0;
          mouseDeltaY = 0;
          prevMouseX = mouse.x;
          prevMouseY = mouse.y;

          controls.enabled = true;
          controls.enableDamping = true;
          controls.enablePan = true;
          controls.enableRotate = true;
          controls.enableZoom = false;

          controls.minDistance = 1;
          controls.maxDistance = 50;
          controls.minAzimuthAngle = -0.65;
          controls.maxAzimuthAngle = -0.55;
          controls.minPolarAngle = Math.PI / 2.45;
          controls.maxPolarAngle = Math.PI / 2.42;

          stopControlsMomentum();
          controls.update();
          setPanOrigin();

          window.removeEventListener("mousemove", handleMouseMove);
          window.removeEventListener("click", handleClick);

          window.addEventListener("mousemove", handleMouseMove);
          window.addEventListener("click", handleClick);

          targetAzimuth = controls.getAzimuthalAngle();
          targetPolar = controls.getPolarAngle();
          steerAzimuth = NaN;
          steerPolar = NaN;

          // wait a tiny bit before allowing main logic again
          const token = ++returnToken;
          setTimeout(() => {
            if (isDisposed || token !== returnToken) return; // a newer move owns the state
            isUserControllingCamera = false;
            isReturningToMain = false;
          }, 120);

          return;
        }

        if (activeDestination === "info" && selectedBuilding) {
          // SECOND_SCREEN = false: stay in the city, show building info only
          window.removeEventListener("mousemove", handleMouseMove);
          window.removeEventListener("click", handleClick);

          isolateBuilding(selectedBuilding);
          disposeActiveModule = showBuildingInfoPanel(
            selectedBuilding.name,
            handleBackToMain,
          );
        } else if (
          activeDestination === "roadshow" ||
          activeDestination === "wallPainting" ||
          activeDestination === "digitalMarketing" ||
          activeDestination === "fixtures" ||
          activeDestination === "event" ||
          activeDestination === "adinnHQ" ||
          activeDestination === "mediaAds" ||
          activeDestination === "sinageSide"
        ) {
          window.removeEventListener("mousemove", handleMouseMove);
          window.removeEventListener("click", handleClick);

          setMainSceneVisible(false);

          if (activeDestination === "roadshow") {
            loadRoadshowModule();
          } else if (activeDestination === "wallPainting") {
            loadWallPaintingModule();
          } else if (activeDestination === "digitalMarketing") {
            loadDigitalMarketingModule();
          } else if (activeDestination === "fixtures") {
            loadFixturesModule();
          } else if (activeDestination === "event") {
            loadEventModule();
          } else if (activeDestination === "adinnHQ") {
            loadAdinnHQModule();
          } else if (activeDestination === "mediaAds") {
            loadMediaAdsModule();
          } else if (activeDestination === "sinageSide") {
            loadSinageSideModule();
          }
        }
      }

      renderer.render(scene, camera);
    }

    let modelsLoaded = 0;
    const totalModels = buildingModels.length;
    let modelsReady = false;

    preloadModels();
    animate();

    function preloadModels(options?: {
      skipIntro?: boolean;
      onComplete?: () => void;
    }) {
      const { skipIntro = false, onComplete } = options ?? {};

      modelsLoaded = 0;
      modelsReady = false;

      Object.keys(buildingGroups).forEach((key) => {
        delete buildingGroups[key];
      });

      buildingModels.forEach((name) => {
        const path = `/models/${name}.glb`;

        loader.load(path, (gltf: GLTF) => {
          const model = gltf.scene;

          if (name === "all_services" && gltf.animations.length > 0) {
            mixer = new THREE.AnimationMixer(model);

            gltf.animations.forEach((clip, index) => {
              console.log(`Playing clip ${index}: ${clip.name}`);

              const action = mixer!.clipAction(clip);
              action.reset();
              action.play();
            });
          }

          const ledVideoScreenNames = ["l_type_led_screen", "l_type_led_screen_1"];
          const signageVideoScreenNames = ["signage_board_led"];

          model.traverse((obj: THREE.Object3D) => {
            if ((obj as THREE.Mesh).isMesh) {
              const mesh = obj as THREE.Mesh;
              storeOriginalMaterial(mesh);
            }

            if ((obj as THREE.Mesh).isMesh && obj.name === "Ground1") {
              const mesh = obj as THREE.Mesh;

              if (Array.isArray(mesh.material)) {
                mesh.material.forEach((mat: any) => {
                  if (mat.color) {
                    mat.color.set("#b9b9b9");
                    mat.userData.originalColor = mat.color.clone();
                  }
                });
              } else {
                const material = mesh.material as any;
                if (material.color) {
                  material.color.set("#b9b9b9");
                  material.userData.originalColor = material.color.clone();
                }
              }
            }

            if (obj.name.endsWith("_grp")) {
              buildingGroups[obj.name] = obj;
            }

            if ((obj as THREE.Mesh).isMesh && ledVideoScreenNames.includes(obj.name)) {
              const mesh = obj as THREE.Mesh;

              mesh.material = new THREE.MeshBasicMaterial({
                map: ledVideoTexture,
                toneMapped: false,
                side: THREE.DoubleSide,
              });
              mesh.material.userData.originalColor = (mesh.material as THREE.MeshBasicMaterial).color.clone();
              mesh.material.userData.dimOnFade = true;
              setupFadeShader(mesh.material);
            }

            if ((obj as THREE.Mesh).isMesh && signageVideoScreenNames.includes(obj.name)) {
              const mesh = obj as THREE.Mesh;

              mesh.material = new THREE.MeshBasicMaterial({
                map: signageVideoTexture,
                toneMapped: false,
                side: THREE.DoubleSide,
              });
              mesh.material.userData.originalColor = (mesh.material as THREE.MeshBasicMaterial).color.clone();
              mesh.material.userData.dimOnFade = true;
              setupFadeShader(mesh.material);
            }
          });

          model.scale.set(1, 1, 1);
          model.position.set(0, 0, 0);
          model.rotation.set(0, 0, 0);
          model.visible = false;

          scene.add(model);
          modelCache[name] = model;


          if (name === "all_services") {
            console.log("===== all_services : all objects =====");

            model.traverse((obj: THREE.Object3D) => {
              console.log("object name:", obj.name, "| type:", obj.type);
            });
          }

          if (name === "all_services") {
            model.visible = true;
            currentModel = model;
          }

          model.traverse((obj: any) => {
            if (obj.isMesh) {
              obj.frustumCulled = true;
              obj.castShadow = false;
              obj.receiveShadow = false;
            }
          });

          modelsLoaded++;

          if (modelsLoaded === totalModels) {
            modelsReady = true;

            // fit the resting home view to the actual city bounds (before intro starts)
            if (modelCache.all_services) computeHomeBox(modelCache.all_services);
            fitHomeView();
            console.log("All models loaded.");

            const finishLoad = () => {
              if (skipIntro) {
                introState.finished = true;
                introCanStart = false;
                onComplete?.();
                return;
              }

              if (ENABLE_INTRO) {
                introState.progress = 0;
                introState.finished = false;

                introRig.position.copy(introVisibleStartCameraPosition);
                introRig.target.copy(introVisibleStartTarget);

                camera.position.copy(introVisibleStartCameraPosition);
                controls.target.copy(introVisibleStartTarget);
                camera.lookAt(introVisibleStartTarget);

                introCanStart = true;
              } else {
                introState.finished = true;

                camera.position.copy(endCameraPosition);
                controls.target.copy(endTarget);
                camera.lookAt(endTarget);

                controls.enabled = true;
                controls.minDistance = 1;
                controls.maxDistance = 50;
                controls.minAzimuthAngle = -0.65;
                controls.maxAzimuthAngle = -0.55;

                targetAzimuth = controls.getAzimuthalAngle();
                targetPolar = controls.getPolarAngle();
          steerAzimuth = NaN;
          steerPolar = NaN;
              }

              onComplete?.();
            };

            if (!skipIntro && loaderRef.current) {
              loaderRef.current.style.opacity = "0";

              setTimeout(() => {
                if (!loaderRef.current) return;
                loaderRef.current.style.display = "none";
                finishLoad();
              }, 500);
            } else {
              finishLoad();
            }
          }
        });
      });
    }

    /* RESIZE */
    const handleResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);

      // re-fit framing once the resize settles (debounced, no per-event work)
      if (refitTimer) clearTimeout(refitTimer);
      refitTimer = setTimeout(refitAfterResize, 150);
    };
    let refitTimer: ReturnType<typeof setTimeout> | null = null;

    function refitAfterResize() {
      refitTimer = null;
      if (isDisposed || !modelsReady) return;
      const shift = fitHomeView(); // also updates the intro end if it is still running
      if (!shift) return;

      if (
        currentScreen === "main" &&
        introState.finished &&
        !flyState.isFlying &&
        !isReturningToMain
      ) {
        // keep any current steering/pan offset, move the whole view by the new fit delta
        camera.position.add(shift.position);
        controls.target.add(shift.target);
        cameraRig.position.copy(camera.position);
        cameraRig.target.copy(controls.target);
        panOrigin.add(shift.target);
        camera.lookAt(controls.target);
      } else if (currentScreen === "info" && selectedBuilding && !flyState.isFlying) {
        const pos = camera.position.clone();
        const tgt = controls.target.clone();
        // isolated building: the group is the only visible part, so its box is the framing
        fitServiceView(selectedBuilding, pos, tgt);
        camera.position.copy(pos);
        controls.target.copy(tgt);
        camera.lookAt(tgt);
      }
    }

    window.addEventListener("resize", handleResize);

    const handleMouseMove = (event: MouseEvent) => {
      const newMouseX = (event.clientX / window.innerWidth) * 2 - 1;
      const newMouseY = -(event.clientY / window.innerHeight) * 2 + 1;

      mouse.x = newMouseX;
      mouse.y = newMouseY;

      mouseDeltaX = THREE.MathUtils.clamp(newMouseX - prevMouseX, -0.05, 0.05);
      mouseDeltaY = THREE.MathUtils.clamp(newMouseY - prevMouseY, -0.05, 0.05);

      prevMouseX = newMouseX;
      prevMouseY = newMouseY;

      // hover uses canvas-relative coordinates (correct when the page is scrolled)
      const rect = renderer.domElement.getBoundingClientRect();
      hoverPointerInside =
        event.clientX >= rect.left &&
        event.clientX <= rect.right &&
        event.clientY >= rect.top &&
        event.clientY <= rect.bottom;
      hoverMouse.set(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1,
      );

      if (introState.finished) mouseMovedAfterIntro = true;
      // (hover no longer waits for the mouse to stop: it resolves every frame)
    };

    window.addEventListener("mousemove", handleMouseMove);

    // pointer left the window / tab lost focus: restore the city
    const handlePointerLeave = () => {
      hoverPointerInside = false;
    };
    document.documentElement.addEventListener("mouseleave", handlePointerLeave);
    window.addEventListener("blur", handlePointerLeave);

    function loadRoadshowModule() {
      controls.enableZoom = false;

      import("./lib/roadshowModule").then((mod) => {
        disposeActiveModule = mod.initRoadshow({
          scene,
          camera,
          controls,
          renderer,
          onBackToMain: handleBackToMain,
        });
      });
    }

    function handleBackToMain() {
      if (disposeActiveModule) {
        disposeActiveModule();
        disposeActiveModule = null;
      }

      activeDestination = "backToMain";
      isReturningToMain = true;
      hoveredBuilding = null;
      selectedBuilding = null;
      restoreIsolatedBuilding();
      resetBuildingColors();
      mouseMovedAfterIntro = false;
      isUserControllingCamera = true;

      // freeze controls immediately so there is no settling / damping shake
      controls.enabled = false;
      controls.enableDamping = false;
      stopControlsMomentum();
      controls.update();
      returnToken++;

      // show main city immediately, no reload
      setMainSceneVisible(true);

      // start tween from exact current module camera state
      cameraRig.position.copy(camera.position);
      cameraRig.target.copy(controls.target);

      startFlyToTarget({
        camera,
        controls,
        rig: cameraRig,
        flyState,
        destinationPosition: endCameraPosition.clone(),
        destinationTarget: endTarget.clone(),
        duration: 2.8,
        ease: "power3.inOut",
      });
    }
    function loadWallPaintingModule() {
      controls.enableZoom = false;

      import("./lib/wallPaintingModule").then((mod) => {
        disposeActiveModule = mod.initWallPainting({
          scene,
          camera,
          controls,
          renderer,
          onBackToMain: handleBackToMain,
        });
      });
    }

    function loadDigitalMarketingModule() {
      controls.enableZoom = false;

      import("./lib/digitalMarketingModule").then((mod) => {
        disposeActiveModule = mod.initDigitalMarketing({
          scene,
          camera,
          controls,
          renderer,
          onBackToMain: handleBackToMain,
        });
      });
    }

    function loadAdinnHQModule() {
      controls.enableZoom = false;

      import("./lib/adinnHQModule").then((mod) => {
        disposeActiveModule = mod.initAdinnHQ({
          scene,
          camera,
          controls,
          renderer,
          onBackToMain: handleBackToMain,
        });
      });
    }

    function loadMediaAdsModule() {
      controls.enableZoom = false;

      import("./lib/mediaAdsModule").then((mod) => {
        disposeActiveModule = mod.initMediaAds({
          scene,
          camera,
          controls,
          renderer,
          onBackToMain: handleBackToMain,
        });
      });
    }

    function loadSinageSideModule() {
      controls.enableZoom = false;

      import("./lib/sinageSideModule").then((mod) => {
        disposeActiveModule = mod.initSinageSide({
          scene,
          camera,
          controls,
          renderer,
          onBackToMain: handleBackToMain,
        });
      });
    }
    function loadFixturesModule() {
      controls.enableZoom = false;

      import("./lib/fixturesModule").then((mod) => {
        disposeActiveModule = mod.initFixtures({
          scene,
          camera,
          controls,
          renderer,
          onBackToMain: handleBackToMain,
        });
      });
    }

    function loadEventModule() {
      controls.enableZoom = false;

      import("./lib/eventModule").then((mod) => {
        disposeActiveModule = mod.initEvent({
          scene,
          camera,
          controls,
          renderer,
          onBackToMain: handleBackToMain,
        });
      });
    }

    function disposeModel(model: THREE.Object3D) {
      model.traverse((obj: any) => {
        if (obj.isMesh) {
          if (obj.geometry) obj.geometry.dispose();

          if (obj.material) {
            if (Array.isArray(obj.material)) {
              obj.material.forEach((m: any) => m.dispose());
            } else {
              obj.material.dispose();
            }
          }
        }
      });

      scene.remove(model);
    }

    function getFocusTargetFromObject(obj: THREE.Object3D) {
      const box = new THREE.Box3().setFromObject(obj);
      const center = new THREE.Vector3();
      const size = new THREE.Vector3();

      box.getCenter(center);
      box.getSize(size);

      center.y += size.y * 0.2;
      return center;
    }

    // Frame the selected building's real bounds (Box3 of its group) from the incoming view
    // direction, left of the info card and below the header, with a safe margin.
    const SERVICE_MARGIN = 0.08;
    const HOME_MARGIN = 0.05;
    const _fitDir = new THREE.Vector3();
    const _fitBox = new THREE.Box3();

    function fitServiceView(
      building: THREE.Object3D,
      position: THREE.Vector3,
      target: THREE.Vector3,
    ) {
      _fitDir.subVectors(position, target);
      _fitBox.setFromObject(building);
      fitBoxToRegion({
        camera,
        boxes: [_fitBox],
        viewDirection: _fitDir,
        region: getViewRegion({ withInfoPanel: true, margin: SERVICE_MARGIN }),
        outPosition: position,
        outTarget: target,
      });
    }

    // Home view: same direction as the original resting camera, distance/offset fitted to the
    // whole city (road ring + every *_building_grp; metro backdrop and GROUND_PLANE excluded).
    const HOME_VIEW_DIR = endCameraPosition.clone().sub(endTarget);
    const homeBoxes: THREE.Box3[] = [];
    const HOME_MAX_DISTANCE = 80; // portrait phones: do not shrink the city into a dot

    function computeHomeBox(model: THREE.Object3D) {
      homeBoxes.length = 0;
      const road = model.getObjectByName("road");
      if (road) homeBoxes.push(new THREE.Box3().setFromObject(road));
      Object.entries(buildingGroups).forEach(([name, grp]) => {
        if (name.endsWith("_building_grp")) homeBoxes.push(new THREE.Box3().setFromObject(grp));
      });
    }

    // returns the world-space shift applied to the resting view (for resize)
    function fitHomeView() {
      if (homeBoxes.length === 0) return null;
      const oldPos = endCameraPosition.clone();
      const oldTarget = endTarget.clone();
      const ok = fitBoxToRegion({
        camera,
        boxes: homeBoxes,
        maxDistance: HOME_MAX_DISTANCE,
        viewDirection: HOME_VIEW_DIR,
        region: getViewRegion({ withInfoPanel: false, margin: HOME_MARGIN }),
        outPosition: endCameraPosition,
        outTarget: endTarget,
      });
      if (!ok) return null;
      introState.endPosition.copy(endCameraPosition);
      introState.endTarget.copy(endTarget);
      return {
        position: endCameraPosition.clone().sub(oldPos),
        target: endTarget.clone().sub(oldTarget),
      };
    }

    // only a real click on the canvas selects: not clicks on the header / cards over it,
    // and not the release of a pan/rotate drag
    const pointerDownAt = { x: 0, y: 0, valid: false };
    const handleCanvasPointerDown = (event: PointerEvent) => {
      pointerDownAt.x = event.clientX;
      pointerDownAt.y = event.clientY;
      pointerDownAt.valid = true;
    };
    renderer.domElement.addEventListener("pointerdown", handleCanvasPointerDown);
    const CLICK_DRAG_TOLERANCE = 6; // px

    const handleClick = (event: MouseEvent) => {
      if (event.target !== renderer.domElement) return;
      if (
        !pointerDownAt.valid ||
        Math.hypot(event.clientX - pointerDownAt.x, event.clientY - pointerDownAt.y) >
          CLICK_DRAG_TOLERANCE
      ) {
        pointerDownAt.valid = false;
        return;
      }
      pointerDownAt.valid = false;
      const clickMouse = new THREE.Vector2(
        (event.clientX / window.innerWidth) * 2 - 1,
        -(event.clientY / window.innerHeight) * 2 + 1,
      );

      raycaster.setFromCamera(clickMouse, camera);

      const intersects = raycaster.intersectObjects(
        Object.values(buildingGroups),
        true,
      );

      if (intersects.length === 0) return;

      let obj: THREE.Object3D | null = intersects[0].object;

      // child mesh -> its parent building group
      while (obj && !obj.name.endsWith("_building_grp")) {
        obj = obj.parent;
      }

      if (obj && isHoverable(obj.name)) {
        // same building clicked again while its fly is running: keep the current move
        if (flyState.isFlying && obj === selectedBuilding) return;
        // replacing a running fly: start with speed (ease-out) instead of from rest,
        // otherwise the camera brakes to zero and re-accelerates (visible jerk)
        const replacingFly = flyState.isFlying;
        returnToken++;
        stopControlsMomentum();
        console.log("✅ CLICK DETECTED:", obj.name);

        mouseMovedAfterIntro = false;
        hoveredBuilding = null;
        isUserControllingCamera = true;

        const screen: BuildingScreen | undefined = buildingScreens[obj.name];
        const openSecondScreen = SECOND_SCREEN && !!screen;

        selectedBuilding = obj;
        currentScreen = openSecondScreen ? screen : "info";
        activeDestination = openSecondScreen ? screen : "info";

        let destinationPosition: THREE.Vector3;
        let destinationTarget: THREE.Vector3;

        if (screen) {
          destinationPosition = cameraTargets[screen].position.clone();
          destinationTarget = cameraTargets[screen].target.clone();
        } else {
          // no preset camera (e.g. OOH): frame the building from the main view angle
          destinationTarget = getFocusTargetFromObject(obj);
          destinationPosition = endCameraPosition
            .clone()
            .sub(endTarget)
            .setLength(22)
            .add(destinationTarget);
        }

        // info panel mode: keep clicked building in color, grey the others, and frame the
        // building's real bounds (preset view direction kept) left of the info card
        if (!openSecondScreen) {
          highlightOtherBuildings(obj.name);
          fitServiceView(obj, destinationPosition, destinationTarget);
        }

        controls.enableZoom = true;

        startFlyToTarget({
          camera,
          controls,
          rig: cameraRig,
          flyState,
          destinationPosition,
          destinationTarget,
          duration: replacingFly ? 1.8 : 2.5,
          ease: replacingFly ? "power3.out" : "power4.inOut",
        });

        controls.enabled = false;
        controls.enableDamping = false;
      }
    };

    window.addEventListener("click", handleClick);

    controls.addEventListener("start", () => {
      isUserControllingCamera = true;
    });

    controls.addEventListener("end", () => {
      setTimeout(() => {
        isUserControllingCamera = false;
      }, 100); // small delay prevents accidental hover switch
    });

    controls.addEventListener("change", () => {
      //       console.log(`
      // garageCameraPosition:
      // ${camera.position.x},
      // ${camera.position.y},
      // ${camera.position.z}

      // garageTarget:
      // ${controls.target.x},
      // ${controls.target.y},
      // ${controls.target.z}
      //   `);
    });
    function setMainSceneVisible(visible: boolean) {
      Object.values(modelCache).forEach((model) => {
        model.visible = visible;
      });
    }

    // hide every city mesh except the selected building (visibility only, nothing removed)
    function isolateBuilding(building: THREE.Object3D) {
      Object.values(modelCache).forEach((model) => {
        model.traverse((obj: THREE.Object3D) => {
          if (!(obj as THREE.Mesh).isMesh || !obj.visible) return;

          let parent: THREE.Object3D | null = obj;
          while (parent && parent !== building) parent = parent.parent;
          if (parent) return; // part of the selected building

          obj.visible = false;
          hiddenForFocus.push(obj);
        });
      });
    }

    function restoreIsolatedBuilding() {
      hiddenForFocus.forEach((obj) => (obj.visible = true));
      hiddenForFocus.length = 0;
    }

    return () => {
      isDisposed = true;
      // remove the canvas first: if any later cleanup step throws (React dev runs effects twice), a stale canvas must not stay over the live one
      renderer.domElement.remove();

      window.removeEventListener("resize", handleResize);
      if (refitTimer) clearTimeout(refitTimer);
      window.removeEventListener("mousemove", handleMouseMove);
      document.documentElement.removeEventListener("mouseleave", handlePointerLeave);
      window.removeEventListener("blur", handlePointerLeave);
      window.removeEventListener("click", handleClick);
      renderer.domElement.removeEventListener("pointerdown", handleCanvasPointerDown);
      if (flyState.tween) {
        flyState.tween.kill();
      }
      cancelAnimationFrame(animationId);

      controls.dispose();
      dracoLoader.dispose();

      ledVideo.pause();
      ledVideo.src = "";

      signageVideo.pause();
      signageVideo.src = "";

      ledVideoTexture.dispose();
      signageVideoTexture.dispose();

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).geometry) {
          (obj as THREE.Mesh).geometry.dispose();
        }

        if ((obj as THREE.Mesh).material) {
          const material = (obj as THREE.Mesh).material;

          if (Array.isArray(material)) {
            material.forEach((m) => m.dispose());
          } else {
            material.dispose();
          }
        }
      });

      if (renderer) renderer.dispose();

    };
  }, []);

  return (
    <div
      style={{
        width: "100%",
        height: "100vh",
        overflow: "hidden",
        position: "relative",
      }}
    >
      <video
        ref={loaderRef}
        src="/adinn-loader.webm"
        autoPlay
        muted
        loop
        playsInline
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
          zIndex: 5,
          transition: "opacity 0.5s ease",
        }}
      />

      <div
        ref={mountRef}
        style={{
          width: "100%",
          height: "100%",
        }}
      />
    </div>
  );
}
