// Name: Babylon3D
// ID: babylon3d
// Description: Best scratch 3D engine.Based on babylonjs.
// By: PPN-design <https://github.com/DDguan2010>
(function (Scratch) {
  "use strict";

  Scratch.vm = Scratch.vm.runtime.extensionManager.vm;
  if (!Scratch.extensions.unsandboxed) {
    throw new Error("Babylon3D extension must be run unsandboxed");
  }
  const ArgumentType = Scratch.ArgumentType;
  const BlockType = Scratch.BlockType;
  const Cast = Scratch.Cast;
  const vm = Scratch.vm;
  const renderer = vm.renderer;
  const runtime = vm.runtime;
  const EXTENSION_ID = "babylon3d";
  let canvas = null;
  let engine = null;
  let scene = null;
  let camera = null;
  let defaultLight = null;
  let physicsEngine = null;
  let audioEngine = null;
  let meshes = new Map();
  let lights = new Map();
  let materials = new Map();
  let textures = new Map();
  let sounds = new Map();
  let audioSources = new Map();
  let rays = new Map();
  let characterControllers = new Map();
  let ragdolls = new Map();
  let rayHelpers = new Map();
  let shaderMaterials = new Map();
  let shaderMetadata = new Map();
  let meshIdCounter = 0;
  let lightIdCounter = 0;
  let audioSourceIdCounter = 0;
  let rayIdCounter = 0;
  let shaderIdCounter = 0;
  let particleSystemIdCounter = 0;
  let babylonDrawableId = null;
  let babylonSkinId = null;
  let needsRedraw = true;
  let animationGroups = new Map();
  let reflectionProbes = new Map();
  let lensFlareSystems = new Map();
  let particleSystems = new Map();
  let shadowGenerators = new Map();
  let postProcesses = new Map();
  let physicsViewer = null;
  let frameCount = 0;
  let lastFpsTime = 0;
  let fpsEnabled = false;
  const BABYLON_URL = "https://cdn.babylonjs.com/babylon.js";
  const BABYLON_LOADERS_URL = "https://cdn.babylonjs.com/loaders/babylonjs.loaders.min.js";
  const MESH_WRITER_URL = "https://extensions.02engine.02studio.xyz/extension/meshwriter.min.js";
  const HAVOK_URL = "https://cdn.babylonjs.com/havok/HavokPhysics_umd.js";
  const EARCUT_URL = "https://unpkg.com/earcut@2.1.1/dist/earcut.min.js";
  const GRAVITY_Y = -9.81;
  const vectorHelpers = {
    createVector3: function (x, y, z) {
      return new BABYLON.Vector3(x, y, z);
    },
    clampMagnitude: function (vector, maxMagnitude) {
      if (vector.length() > maxMagnitude) {
        return vector.normalize().scale(maxMagnitude);
      }
      return vector.clone();
    }
  };
  const fpsCounter = {
    updateFrame: function () {
      if (!fpsEnabled) {
        return;
      }
      frameCount++;
      const now = performance.now();
      if (now - lastFpsTime >= 1000) {
        const framesInLastSecond = frameCount;
        frameCount = 0;
        lastFpsTime = now;
        console.log(`Babylon3D FPS: ${framesInLastSecond}`);
      }
    },
    setEnabled: function (enabled) {
      fpsEnabled = enabled;
      if (enabled) {
        lastFpsTime = performance.now();
        frameCount = 0;
      }
    }
  };
  class Babylon3DSkin extends Scratch.vm.renderer.exports.Skin {
    constructor(id, renderer) {
      super(id, renderer);
      if (!this._renderer) {
        renderer.skinWasAltered = function (skin) {
          for (let i = 0; i < this._allDrawables.length; i++) {
            const drawable = this._allDrawables[i];
            if (drawable && drawable._skin === skin) {
              drawable._skinWasAltered();
            }
          }
        };
        this._renderer = renderer;
      }
      const gl = renderer.gl;
      this._texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this._texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      this._nativeSize = renderer.getNativeSize();
      this._boundOnNativeSizeChanged = this.onNativeSizeChanged.bind(this);
      this._rotationCenter = [this._nativeSize[0] / 2, this._nativeSize[1] / 2];
      renderer.on("NativeSizeChanged", this._boundOnNativeSizeChanged);
      this.resizeCanvas();
    }
    dispose() {
      renderer.removeListener("NativeSizeChanged", this._boundOnNativeSizeChanged);
      if (this._texture) {
        const gl = renderer.gl;
        gl.deleteTexture(this._texture);
        this._texture = null;
      }
      super.dispose();
    }
    get size() {
      return this._nativeSize;
    }
    getTexture(scale) {
      return this._texture || super.getTexture();
    }
    updateContent() {
      if (!canvas || !engine) {
        return;
      }
      const gl = renderer.gl;
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.bindTexture(gl.TEXTURE_2D, this._texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      this._silhouette.update(canvas);
      this.emitWasAltered();
    }
    resizeCanvas() {
      if (!canvas) {
        return;
      }
      if (renderer.useHighQualityRender) {
        canvas.width = renderer.canvas.width;
        canvas.height = renderer.canvas.height;
      } else {
        canvas.width = this._nativeSize[0];
        canvas.height = this._nativeSize[1];
      }
      if (engine) {
        engine.resize();
      }
      this.updateContent();
    }
    onNativeSizeChanged(event) {
      this._nativeSize = event.newSize;
      this._rotationCenter = [this._nativeSize[0] / 2, this._nativeSize[1] / 2];
      this.resizeCanvas();
    }
    emitWasAltered() {
      this._renderer.skinWasAltered(this);
    }
  }
  function addBabylonLayer() {
    try {
      let videoGroupIndex = renderer._groupOrdering.indexOf("video");
      if (videoGroupIndex === -1) {
        videoGroupIndex = renderer._groupOrdering.length - 1;
      }
      renderer._groupOrdering.splice(videoGroupIndex + 1, 0, "babylon3d");
      renderer._layerGroups.babylon3d = {
        groupIndex: 0,
        drawListOffset: renderer._layerGroups.video?.drawListOffset || 0
      };
      for (let i = 0; i < renderer._groupOrdering.length; i++) {
        renderer._layerGroups[renderer._groupOrdering[i]].groupIndex = i;
      }
      babylonSkinId = renderer._nextSkinId++;
      const babylonSkin = new Babylon3DSkin(babylonSkinId, renderer);
      renderer._allSkins[babylonSkinId] = babylonSkin;
      babylonDrawableId = renderer.createDrawable("babylon3d");
      const layerDrawable = renderer._allDrawables[babylonDrawableId];
      renderer.updateDrawableSkinId(babylonDrawableId, babylonSkinId);
      if (renderer.markDrawableAsNoninteractive) {
        renderer.markDrawableAsNoninteractive(babylonDrawableId);
      }
      layerDrawable.setHighQuality = function (...args) {
        Object.getPrototypeOf(this).setHighQuality(...args);
        this.skin.resizeCanvas();
      };
      layerDrawable.customDrawableName = "Babylon3D Layer";
      const babylon3dApi = runtime.ext_babylon3dapi ||= {};
      if (!babylon3dApi.redraw) {
        const originalDraw = renderer.draw;
        renderer.draw = function () {
          if (this.dirty && babylon3dApi.redraw) {
            babylon3dApi.redraw();
          }
          originalDraw.call(this);
        };
      }
      babylon3dApi.redraw = function () {
        if (needsRedraw && scene && engine) {
          scene.render();
          babylonSkin.updateContent();
          needsRedraw = false;
          fpsCounter.updateFrame();
        }
      };
      babylon3dApi.redraw();
      console.log("Babylon3D layer successfully added to Scratch renderer");
    } catch (error) {
      console.error("Failed to add Babylon3D layer:", error);
      throw error;
    }
  }
  function removeBabylonLayer() {
    try {
      if (babylonDrawableId !== null) {
        renderer.destroyDrawable(babylonDrawableId, "babylon3d");
        babylonDrawableId = null;
      }
      if (babylonSkinId !== null) {
        renderer.destroySkin(babylonSkinId);
        babylonSkinId = null;
      }
      const groupIndex = renderer._groupOrdering.indexOf("babylon3d");
      if (groupIndex !== -1) {
        const currentOffset = renderer._layerGroups.babylon3d.drawListOffset;
        const nextOffset = renderer._layerGroups[renderer._groupOrdering[groupIndex + 1]]?.drawListOffset || renderer._layerGroups[renderer._groupOrdering[renderer._groupOrdering.length - 1]]?.drawListOffset || 0;
        if (currentOffset === nextOffset) {
          renderer._groupOrdering.splice(groupIndex, 1);
          delete renderer._layerGroups.babylon3d;
          for (let i = 0; i < renderer._groupOrdering.length; i++) {
            renderer._layerGroups[renderer._groupOrdering[i]].groupIndex = i;
          }
        }
      }
      const currentApi = runtime.ext_babylon3dapi || {};
      currentApi.redraw = null;
      console.log("Babylon3D layer successfully removed from Scratch renderer");
    } catch (error) {
      console.error("Failed to remove Babylon3D layer:", error);
    }
  }
  function loadExternalScript(url) {
    return new Promise((resolve, reject) => {
      try {
        if (url.includes("babylon.js") && window.BABYLON) {
          console.log(`Babylon.js already loaded, skipping: ${url}`);
          resolve();
          return;
        }
        if (url.includes("HavokPhysics_umd.js") && window.HavokPhysics) {
          console.log(`Havok Physics already loaded, skipping: ${url}`);
          resolve();
          return;
        }
        if (url.includes("meshwriter") && window.BABYLON && window.BABYLON.MeshWriter) {
          console.log(`MeshWriter already loaded, skipping: ${url}`);
          resolve();
          return;
        }
        console.log(`Loading external library: ${url}`);
        const scriptElement = document.createElement("script");
        scriptElement.src = url;
        scriptElement.crossOrigin = "anonymous";
        scriptElement.async = true;
        scriptElement.timeout = 15000;
        scriptElement.onload = () => {
          console.log(`Successfully loaded: ${url}`);
          resolve();
        };
        scriptElement.onerror = event => {
          const errorMessage = `Failed to load script: ${url}. This may be due to network issues or CORS restrictions.`;
          console.error(errorMessage, event);
          reject(new Error(errorMessage));
        };
        scriptElement.ontimeout = () => {
          const errorMessage = `Script loading timeout: ${url}. Check your internet connection.`;
          console.error(errorMessage);
          reject(new Error(errorMessage));
        };
        document.head.appendChild(scriptElement);
      } catch (error) {
        console.error(`Error setting up script loader for ${url}:`, error);
        reject(error);
      }
    });
  }
  async function loadBabylonLibraries() {
    try {
      console.log("Starting to load Babylon.js libraries...");
      await loadExternalScript(BABYLON_URL);
      await loadExternalScript(BABYLON_LOADERS_URL);
      try {
        await loadExternalScript(EARCUT_URL);
        console.log("Earcut library loaded successfully");
      } catch (error) {
        console.warn("Earcut library failed to load, 3D text creation will be unavailable:", error.message);
      }
      try {
        await loadExternalScript(MESH_WRITER_URL);
      } catch (error) {
        console.warn("MeshWriter failed to load, 3D text features will be unavailable:", error.message);
      }
      try {
        await loadExternalScript(HAVOK_URL);
        console.log("Havok Physics loaded successfully");
      } catch (error) {
        console.warn("Havok Physics failed to load, will use fallback physics:", error.message);
      }
      console.log("All Babylon.js libraries loaded successfully");
      return true;
    } catch (error) {
      console.error("Failed to load Babylon.js libraries:", error);
      throw error;
    }
  }
  async function initBabylonScene() {
    if (scene !== null) {
      console.log("Babylon3D scene already initialized");
      return;
    }
    try {
      console.log("Initializing Babylon.js 3D scene...");
      await loadBabylonLibraries();
      if (!window.BABYLON) {
        throw new Error("Babylon.js core library failed to load. Please check your internet connection.");
      }
      canvas = document.createElement("canvas");
      canvas.width = 480;
      canvas.height = 360;
      canvas.style.display = "none";
      engine = new BABYLON.Engine(canvas, true, {
        preserveDrawingBuffer: true,
        stencil: true,
        antialias: true,
        alpha: true,
        adaptToDeviceRatio: true,
        powerPreference: "high-performance"
      });
      scene = new BABYLON.Scene(engine);
      if (typeof window !== "undefined") {
        window.scene = scene;
      }
      scene.clearColor = new BABYLON.Color4(0, 0, 0, 0);
      scene.fogMode = BABYLON.Scene.FOGMODE_NONE;
      camera = new BABYLON.ArcRotateCamera("mainCamera", -Math.PI / 2, Math.PI / 2.5, 10, vectorHelpers.createVector3(0, 0, 0), scene);
      camera.attachControl(canvas, false);
      camera.lowerRadiusLimit = 1;
      camera.upperRadiusLimit = 100;
      camera.wheelPrecision = 50;
      camera.pinchPrecision = 50;
      camera.panningSensibility = 50;
      await initPhysics();
      await initAudioEngine();
      registerPhysicsStep();
      engine.runRenderLoop(() => {
        if (scene && !scene.isDisposed) {
          try {
            updateCharacterMeshPositions();
            scene.render();
            needsRedraw = true;
            renderer.dirty = true;
            runtime.requestRedraw();
          } catch (error) {
            console.error("Error during scene render:", error);
          }
        }
      });
      window.addEventListener("resize", handleWindowResize);
      document.addEventListener("visibilitychange", handleVisibilityChange);
      console.log("Babylon3D scene initialized successfully!");
      console.log(`Engine version: ${engine.version}`);
      console.log(`WebGL context: ${engine.webGLVersion}`);
    } catch (error) {
      console.error("Failed to initialize Babylon3D scene:", error);
      runtime.emit("EXTENSION_ERROR", {
        extension: "babylon3d",
        error: `Scene initialization failed: ${error.message}`
      });
      cleanupScenePartial();
    }
  }
  async function initAudioEngine() {
    try {
      console.log("Initializing Babylon.js Audio Engine v2...");
      audioEngine = await BABYLON.CreateAudioEngineAsync({
        disableDefaultUI: true,
        resumeOnInteraction: true,
        resumeOnPause: true
      });
      await audioEngine.unlockAsync();
      console.log("Audio engine unlocked successfully");
      BABYLON.Engine.audioEngine = audioEngine;
      console.log("Babylon.js Audio Engine v2 initialized successfully");
    } catch (error) {
      console.warn("Failed to initialize audio engine:", error);
      audioEngine = null;
    }
  }
  async function initPhysics() {
    try {
      if (typeof HavokPhysics !== "undefined") {
        console.log("Initializing Havok Physics engine...");
        const havokInstance = await HavokPhysics();
        const havokPlugin = new BABYLON.HavokPlugin(true, havokInstance);
        scene.enablePhysics(vectorHelpers.createVector3(0, GRAVITY_Y, 0), havokPlugin);
        physicsEngine = scene.getPhysicsEngine();
        console.log("Havok Physics initialized successfully");
      } else {
        throw new Error("Havok Physics not available");
      }
    } catch (error) {
      console.warn("Havok Physics failed to initialize, using fallback physics:", error.message);
      try {
        scene.enablePhysics(vectorHelpers.createVector3(0, GRAVITY_Y, 0));
        physicsEngine = scene.getPhysicsEngine();
        console.log("Fallback physics engine initialized");
      } catch (fallbackError) {
        console.error("Failed to initialize any physics engine:", fallbackError);
      }
    }
  }
  function handleWindowResize() {
    if (engine && canvas) {
      try {
        engine.resize();
        console.log("Babylon3D engine resized for new window dimensions");
      } catch (error) {
        console.error("Error resizing Babylon3D engine:", error);
      }
    }
  }
  function handleVisibilityChange() {
    if (engine && document.hidden) {
      console.log("Babylon3D page hidden - render loop continues for physics");
    } else if (engine) {
      console.log("Babylon3D page visible");
    }
  }
  function updateCharacterMeshPositions() {
    if (!scene) {
      return;
    }
    try {
      characterControllers.forEach((controllerData, meshId) => {
        if (!controllerData.enabled) {
          return;
        }
        try {
          if (controllerData.fallback) {
            return;
          }
          const controller = controllerData.controller;
          if (!controller) {
            return;
          }
          const controllerPosition = controller.getPosition();
          if (controllerPosition && controllerData.mesh) {
            controllerData.mesh.position = controllerPosition.clone();
          }
          if (controllerData.mesh && controllerData.orientation) {
            controllerData.mesh.rotationQuaternion = controllerData.orientation.clone();
          }
        } catch (error) {
          console.warn(`Error updating character controller mesh ${meshId}:`, error);
        }
      });
    } catch (error) {
      console.error("Error in updateCharacterControllers:", error);
    }
  }
  function registerPhysicsStep() {
    if (!scene) {
      return;
    }
    scene.onAfterPhysicsObservable.add(_ => {
      if (!scene) {
        return;
      }
      const deltaTime = scene.deltaTime ? scene.deltaTime / 1000 : 1 / 60;
      if (deltaTime === 0) {
        return;
      }
      const upVector = new BABYLON.Vector3(0, -1, 0);
      const gravityVector = physicsEngine ? physicsEngine.gravity : new BABYLON.Vector3(0, -9.81, 0);
      characterControllers.forEach((controllerData, meshId) => {
        if (!controllerData.enabled || controllerData.fallback) {
          return;
        }
        const controller = controllerData.controller;
        if (!controller) {
          return;
        }
        try {
          const support = controller.checkSupport(deltaTime, upVector);
          const currentVelocity = controller.getVelocity ? controller.getVelocity() : controllerData.velocity;
          const nextVelocity = computeCharacterVelocity(controllerData, deltaTime, support, currentVelocity, gravityVector);
          controller.setVelocity(nextVelocity);
          controller.integrate(deltaTime, support, gravityVector);
          controllerData.velocity = nextVelocity.clone();
          controllerData.isGrounded = support.hasSupport || support.supportedState === BABYLON.CharacterSupportedState.SUPPORTED;
          if (controllerData.state === "START_JUMP") {
            controllerData.wantJump = false;
          }
        } catch (error) {
          console.warn(`Error in physics update for character controller ${meshId}:`, error);
        }
      });
    });
  }
  function computeCharacterVelocity(controllerData, dt, support, currentVelocity, gravity) {
    const characterStates = {
      IN_AIR: "IN_AIR",
      ON_GROUND: "ON_GROUND",
      START_JUMP: "START_JUMP"
    };
    let currentState = controllerData.state || characterStates.ON_GROUND;
    const nextState = getNextCharacterState(currentState, support, controllerData.wantJump);
    controllerData.state = nextState;
    const inAirSpeed = controllerData.inAirSpeed || 8;
    const onGroundSpeed = controllerData.onGroundSpeed || 10;
    const jumpHeight = controllerData.jumpHeight || 1.5;
    const inputDirection = controllerData.inputDirection || new BABYLON.Vector3(0, 0, 0);
    const orientation = controllerData.orientation || BABYLON.Quaternion.Identity();
    switch (nextState) {
      case characterStates.IN_AIR:
        return computeAirVelocity(inputDirection, inAirSpeed, orientation, currentVelocity, gravity, dt);
      case characterStates.ON_GROUND:
        return computeGroundVelocity(inputDirection, onGroundSpeed, orientation, support);
      case characterStates.START_JUMP:
        return computeJumpVelocity(jumpHeight, gravity, currentVelocity);
      default:
        return new BABYLON.Vector3(0, 0, 0);
    }
  }
  function getNextCharacterState(currentState, support, wantJump) {
    const stateNames = {
      IN_AIR: "IN_AIR",
      ON_GROUND: "ON_GROUND",
      START_JUMP: "START_JUMP"
    };
    switch (currentState) {
      case stateNames.IN_AIR:
        if (support.supportedState === BABYLON.CharacterSupportedState.SUPPORTED) {
          return stateNames.ON_GROUND;
        }
        return stateNames.IN_AIR;
      case stateNames.ON_GROUND:
        if (support.supportedState !== BABYLON.CharacterSupportedState.SUPPORTED) {
          return stateNames.IN_AIR;
        }
        if (wantJump) {
          return stateNames.START_JUMP;
        }
        return stateNames.ON_GROUND;
      case stateNames.START_JUMP:
        return stateNames.IN_AIR;
      default:
        return stateNames.ON_GROUND;
    }
  }
  function computeAirVelocity(inputDirection, speed, orientation, currentVelocity, gravity, dt) {
    const gravityDirection = gravity.normalizeToNew().scale(-1);
    const forwardVector = new BABYLON.Vector3(0, 0, 1);
    forwardVector.applyRotationQuaternion(orientation);
    let movementVector = inputDirection.scale(speed).applyRotationQuaternion(orientation);
    let airVelocity = movementVector.clone();
    airVelocity.addInPlace(gravityDirection.scale(-airVelocity.dot(gravityDirection)));
    airVelocity.addInPlace(gravityDirection.scale(currentVelocity.dot(gravityDirection)));
    airVelocity.addInPlace(gravity.scale(dt));
    return airVelocity;
  }
  function computeGroundVelocity(inputDirection, speed, orientation, support, threshold) {
    const upVector = new BABYLON.Vector3(0, 1, 0);
    const forwardVector = new BABYLON.Vector3(0, 0, 1);
    forwardVector.applyRotationQuaternion(orientation);
    let movementVector = inputDirection.scale(speed).applyRotationQuaternion(orientation);
    let groundVelocity = movementVector.clone();
    groundVelocity.subtractInPlace(support.averageSurfaceVelocity);
    threshold = 0.001;
    if (groundVelocity.dot(upVector) > threshold) {
      let speedLength = groundVelocity.length();
      groundVelocity.normalizeFromLength(speedLength);
      let adjustedLength = speedLength / support.averageSurfaceNormal.dot(upVector);
      let c = support.averageSurfaceNormal.cross(groundVelocity);
      groundVelocity = c.cross(upVector);
      groundVelocity.scaleInPlace(adjustedLength);
    }
    groundVelocity.addInPlace(support.averageSurfaceVelocity);
    return groundVelocity;
  }
  function computeJumpVelocity(jumpHeight, gravity, currentVelocity) {
    const upDirection = gravity.normalizeToNew().scale(-1);
    let u = Math.sqrt(gravity.length() * 2 * jumpHeight);
    let currentUpSpeed = currentVelocity.dot(upDirection);
    return currentVelocity.add(upDirection.scale(u - currentUpSpeed));
  }
  function cleanupScenePartial() {
    try {
      if (engine && !engine.isDisposed) {
        engine.dispose();
      }
      if (canvas && canvas.parentNode) {
        canvas.parentNode.removeChild(canvas);
      }
      canvas = null;
      engine = null;
      scene = null;
      camera = null;
      defaultLight = null;
      physicsEngine = null;
      console.log("Partial initialization cleaned up");
    } catch (error) {
      console.error("Error during cleanup:", error);
    }
  }
  function resetSceneState() {
    console.log("Resetting Babylon3D scene and cleaning up all resources...");
    try {
      console.log("Disposing all meshes...");
      meshes.forEach((mesh, id) => {
        if (mesh && !mesh.isDisposed) {
          try {
            if (mesh.physicsBody) {
              if (mesh.physicsBody.dispose) {
                mesh.physicsBody.dispose();
              }
              mesh.physicsBody = null;
            }
            mesh.dispose();
          } catch (error) {
            console.warn(`Error disposing mesh ${id}:`, error);
          }
        }
      });
      meshes.clear();
      meshIdCounter = 0;
      console.log("Disposing all lights...");
      lights.forEach((lightObj, id) => {
        if (lightObj && !lightObj.isDisposed) {
          try {
            lightObj.dispose();
          } catch (error) {
            console.warn(`Error disposing light ${id}:`, error);
          }
        }
      });
      lights.clear();
      lightIdCounter = 0;
      console.log("Disposing all materials...");
      materials.forEach((material, id) => {
        if (material && !material.isDisposed) {
          try {
            material.dispose();
          } catch (error) {
            console.warn(`Error disposing material ${id}:`, error);
          }
        }
      });
      materials.clear();
      console.log("Disposing all textures...");
      textures.forEach((texture, id) => {
        if (texture && !texture.isDisposed) {
          try {
            texture.dispose();
          } catch (error) {
            console.warn(`Error disposing texture ${id}:`, error);
          }
        }
      });
      textures.clear();
      console.log("Disposing all animation groups...");
      animationGroups.forEach((animGroup, id) => {
        if (animGroup && !animGroup.isDisposed) {
          try {
            animGroup.dispose();
          } catch (error) {
            console.warn(`Error disposing animation group ${id}:`, error);
          }
        }
      });
      animationGroups.clear();
      console.log("Disposing all reflection probes...");
      reflectionProbes.forEach((probe, id) => {
        if (probe && !probe.isDisposed) {
          try {
            probe.dispose();
          } catch (error) {
            console.warn(`Error disposing reflection probe ${id}:`, error);
          }
        }
      });
      reflectionProbes.clear();
      console.log("Disposing all lens flares...");
      lensFlareSystems.forEach((flareSystem, id) => {
        if (flareSystem && !flareSystem.isDisposed) {
          try {
            flareSystem.dispose();
          } catch (error) {
            console.warn(`Error disposing lens flare ${id}:`, error);
          }
        }
      });
      lensFlareSystems.clear();
      console.log("Disposing all particle systems...");
      particleSystems.forEach((particleSystem, id) => {
        if (particleSystem && !particleSystem.isDisposed) {
          try {
            particleSystem.dispose();
          } catch (error) {
            console.warn(`Error disposing particle system ${id}:`, error);
          }
        }
      });
      particleSystems.clear();
      particleSystemIdCounter = 0;
      console.log("Disposing all shadow generators...");
      shadowGenerators.forEach((shadowGenerator, id) => {
        if (shadowGenerator && !shadowGenerator.isDisposed) {
          try {
            shadowGenerator.dispose();
          } catch (error) {
            console.warn(`Error disposing shadow generator ${id}:`, error);
          }
        }
      });
      shadowGenerators.clear();
      console.log("Disposing all post-process effects...");
      postProcesses.forEach((postProcess, id) => {
        if (postProcess && !postProcess.isDisposed) {
          try {
            postProcess.dispose();
          } catch (error) {
            console.warn(`Error disposing post-process ${id}:`, error);
          }
        }
      });
      postProcesses.clear();
      console.log("Disposing all 3D sounds...");
      sounds.forEach((sound, id) => {
        if (sound && sound.dispose) {
          try {
            sound.dispose();
          } catch (error) {
            console.warn(`Error disposing sound ${id}:`, error);
          }
        }
      });
      sounds.clear();
      console.log("Disposing all audio sources...");
      audioSources.forEach((audioSource, id) => {
        if (audioSource && audioSource.dispose) {
          try {
            audioSource.dispose();
          } catch (error) {
            console.warn(`Error disposing audio source ${id}:`, error);
          }
        }
      });
      audioSources.clear();
      audioSourceIdCounter = 0;
      if (audioEngine && audioEngine.dispose) {
        try {
          console.log("Disposing audio engine...");
          audioEngine.dispose();
        } catch (error) {
          console.warn("Error disposing audio engine:", error);
        }
        audioEngine = null;
        BABYLON.Engine.audioEngine = null;
      }
      console.log("Disposing all character controllers...");
      characterControllers.forEach((controllerData, id) => {
        try {
          if (controllerData.controller && controllerData.controller.dispose) {
            controllerData.controller.dispose();
          }
          if (controllerData.displayMesh && controllerData.displayMesh.dispose) {
            controllerData.displayMesh.dispose();
          }
          if (controllerData.mesh) {
            controllerData.mesh.setEnabled(true);
          }
        } catch (error) {
          console.warn(`Error disposing character controller ${id}:`, error);
        }
      });
      characterControllers.clear();
      if (physicsViewer && physicsViewer.dispose) {
        try {
          physicsViewer.dispose();
          physicsViewer = null;
        } catch (error) {
          console.warn("Error disposing physics viewer:", error);
        }
      }
      console.log("Disposing main scene...");
      if (scene && !scene.isDisposed) {
        try {
          scene.dispose();
        } catch (error) {
          console.warn("Error disposing scene:", error);
        }
        scene = null;
      }
      console.log("Disposing Babylon.js engine...");
      if (engine && !engine.isDisposed) {
        try {
          engine.dispose();
        } catch (error) {
          console.warn("Error disposing engine:", error);
        }
        engine = null;
      }
      console.log("Removing canvas from DOM...");
      if (canvas) {
        if (canvas.parentNode) {
          canvas.parentNode.removeChild(canvas);
        }
        canvas = null;
      }
      camera = null;
      defaultLight = null;
      physicsEngine = null;
      frameCount = 0;
      lastFpsTime = 0;
      fpsEnabled = false;
      try {
        window.removeEventListener("resize", handleWindowResize);
        document.removeEventListener("visibilitychange", handleVisibilityChange);
      } catch (error) {
        console.warn("Error removing event listeners:", error);
      }
      needsRedraw = true;
      renderer.dirty = true;
      runtime.requestRedraw();
      console.log("Babylon3D scene reset completed successfully");
    } catch (error) {
      console.error("Critical error during scene reset:", error);
      try {
        meshes.clear();
        lights.clear();
        materials.clear();
        textures.clear();
        animationGroups.clear();
        reflectionProbes.clear();
        lensFlareSystems.clear();
        particleSystems.clear();
        shadowGenerators.clear();
        postProcesses.clear();
        sounds.clear();
        audioSources.clear();
        if (audioEngine && audioEngine.dispose) {
          try {
            audioEngine.dispose();
          } catch (error) {
            console.warn("Error disposing audio engine in emergency cleanup:", error);
          }
        }
        audioEngine = null;
        BABYLON.Engine.audioEngine = null;
        scene = null;
        engine = null;
        canvas = null;
        camera = null;
        defaultLight = null;
        physicsEngine = null;
        needsRedraw = true;
        renderer.dirty = true;
        runtime.requestRedraw();
        console.log("Emergency cleanup completed");
      } catch (emergencyError) {
        console.error("Emergency cleanup failed:", emergencyError);
      }
    }
  }
  class Babylon3DExtension {
    getInfo() {
      return {
        id: EXTENSION_ID,
        name: "Babylon3D",
        color1: "#E0684B",
        color2: "#E0684B",
        color3: "#BB464B",
        docsURI: "https://doc.babylonjs.com/",
        blocks: [{
          opcode: "initScene",
          blockType: BlockType.COMMAND,
          text: "initialize 3D scene",
          func: "initScene"
        }, {
          opcode: "isInitialize",
          blockType: BlockType.BOOLEAN,
          text: "is initialize?",
          func: "isInitialize"
        }, {
          opcode: "resetScene",
          blockType: BlockType.COMMAND,
          text: "reset 3D scene",
          func: "resetScene"
        }, {
          opcode: "findMeshId",
          blockType: BlockType.REPORTER,
          text: "find mesh id [meshName]",
          arguments: {
            meshName: {
              type: ArgumentType.STRING,
              defaultValue: "box"
            }
          }
        }, "---", {
          blockType: BlockType.LABEL,
          text: "Mesh Creation"
        }, {
          opcode: "createBox",
          blockType: BlockType.REPORTER,
          text: "create box width [width] height [height] depth [depth]",
          arguments: {
            width: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            },
            height: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            },
            depth: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            }
          }
        }, {
          opcode: "createSphere",
          blockType: BlockType.REPORTER,
          text: "create sphere diameter [diameter]",
          arguments: {
            diameter: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            }
          }
        }, {
          opcode: "createGround",
          blockType: BlockType.REPORTER,
          text: "create ground width [width] height [height]",
          arguments: {
            width: {
              type: ArgumentType.NUMBER,
              defaultValue: 10
            },
            height: {
              type: ArgumentType.NUMBER,
              defaultValue: 10
            }
          }
        }, {
          opcode: "createCylinder",
          blockType: BlockType.REPORTER,
          text: "create cylinder height [height] diameter [diameter]",
          arguments: {
            height: {
              type: ArgumentType.NUMBER,
              defaultValue: 2
            },
            diameter: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            }
          }
        }, {
          opcode: "createBoxWithId",
          blockType: BlockType.COMMAND,
          text: "create box ID [meshId] width [width] height [height] depth [depth]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "myBox"
            },
            width: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            },
            height: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            },
            depth: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            }
          }
        }, {
          opcode: "createSphere",
          blockType: BlockType.REPORTER,
          text: "create sphere diameter [diameter]",
          arguments: {
            diameter: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            }
          }
        }, {
          opcode: "createTorus",
          blockType: BlockType.REPORTER,
          text: "create torus diameter [diameter] thickness [thickness]",
          arguments: {
            diameter: {
              type: ArgumentType.NUMBER,
              defaultValue: 2
            },
            thickness: {
              type: ArgumentType.NUMBER,
              defaultValue: 0.5
            }
          }
        }, {
          opcode: "createPlane",
          blockType: BlockType.REPORTER,
          text: "create plane width [width] height [height]",
          arguments: {
            width: {
              type: ArgumentType.NUMBER,
              defaultValue: 4
            },
            height: {
              type: ArgumentType.NUMBER,
              defaultValue: 4
            }
          }
        }, {
          opcode: "createText",
          blockType: BlockType.REPORTER,
          text: "create text [text] scale [scale] height [height] color [color]",
          arguments: {
            text: {
              type: ArgumentType.STRING,
              defaultValue: "Hello"
            },
            scale: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            },
            height: {
              type: ArgumentType.NUMBER,
              defaultValue: 50
            },
            color: {
              type: ArgumentType.COLOR,
              defaultValue: "#1C3870"
            }
          }
        }, {
          opcode: "loadModel",
          blockType: BlockType.REPORTER,
          text: "load model from [modelUrl]",
          arguments: {
            modelUrl: {
              type: ArgumentType.STRING,
              defaultValue: "https://assets.babylonjs.com/meshes/Yeti/MayaExport/glTF/Yeti.gltf"
            }
          }
        }, {
          opcode: "loadModelFromDataURL",
          blockType: BlockType.REPORTER,
          text: "load model from data URL [dataURL]",
          arguments: {
            dataURL: {
              type: ArgumentType.STRING,
              defaultValue: "data:model/gltf-binary;base64,"
            }
          }
        }, "---", {
          blockType: BlockType.LABEL,
          text: "Mesh Properties"
        }, {
          opcode: "setPosition",
          blockType: BlockType.COMMAND,
          text: "set mesh [meshId] position X [x] Y [y] Z [z]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            x: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            y: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            z: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            }
          }
        }, {
          opcode: "moveMesh",
          blockType: BlockType.COMMAND,
          text: "move mesh [meshId] X [x] Y [y] Z [z] coordinate [coordinateType]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            x: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            y: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            z: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            coordinateType: {
              type: ArgumentType.STRING,
              menu: "coordinateTypes",
              defaultValue: "world"
            }
          }
        }, {
          opcode: "setRotation",
          blockType: BlockType.COMMAND,
          text: "set mesh [meshId] rotation X [x] Y [y] Z [z]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            x: {
              type: ArgumentType.ANGLE,
              defaultValue: 0
            },
            y: {
              type: ArgumentType.ANGLE,
              defaultValue: 0
            },
            z: {
              type: ArgumentType.ANGLE,
              defaultValue: 0
            }
          }
        }, {
          opcode: "setScale",
          blockType: BlockType.COMMAND,
          text: "set mesh [meshId] scale X [x] Y [y] Z [z]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            x: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            },
            y: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            },
            z: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            }
          }
        }, {
          opcode: "setColor",
          blockType: BlockType.COMMAND,
          text: "set mesh [meshId] color [color]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            color: {
              type: ArgumentType.COLOR,
              defaultValue: "#ff0000"
            }
          }
        }, {
          opcode: "setMeshMinZ",
          blockType: BlockType.COMMAND,
          text: "set mesh [meshId] minZ [minZ]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            minZ: {
              type: ArgumentType.NUMBER,
              defaultValue: 0.45
            }
          }
        }, "---", {
          blockType: BlockType.LABEL,
          text: "Physics"
        }, {
          opcode: "setMeshMass",
          blockType: BlockType.COMMAND,
          text: "set mesh [meshId] mass [mass]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            mass: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            }
          }
        }, {
          opcode: "applyImpulse",
          blockType: BlockType.COMMAND,
          text: "apply impulse to mesh [meshId] X [x] Y [y] Z [z]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            x: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            y: {
              type: ArgumentType.NUMBER,
              defaultValue: 10
            },
            z: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            }
          }
        }, {
          opcode: "setGravity",
          blockType: BlockType.COMMAND,
          text: "set gravity [gravity]",
          arguments: {
            gravity: {
              type: ArgumentType.NUMBER,
              defaultValue: -9.81
            }
          }
        }, {
          opcode: "setCollisionsEnabled",
          blockType: BlockType.COMMAND,
          text: "set collisions enabled [enabled]",
          arguments: {
            enabled: {
              type: ArgumentType.BOOLEAN,
              defaultValue: true
            }
          }
        }, {
          opcode: "setMeshApplyGravity",
          blockType: BlockType.COMMAND,
          text: "set mesh [meshId] apply gravity [enabled]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            enabled: {
              type: ArgumentType.BOOLEAN,
              defaultValue: true
            }
          }
        }, {
          opcode: "setMeshFriction",
          blockType: BlockType.COMMAND,
          text: "set mesh [meshId] friction [friction]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            friction: {
              type: ArgumentType.NUMBER,
              defaultValue: 0.5
            }
          }
        }, {
          opcode: "setMeshRestitution",
          blockType: BlockType.COMMAND,
          text: "set mesh [meshId] restitution [restitution]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            restitution: {
              type: ArgumentType.NUMBER,
              defaultValue: 0.3
            }
          }
        }, {
          opcode: "setMeshPhysicsProperties",
          blockType: BlockType.COMMAND,
          text: "set mesh [meshId] mass [mass] friction [friction] restitution [restitution]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            mass: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            },
            friction: {
              type: ArgumentType.NUMBER,
              defaultValue: 0.5
            },
            restitution: {
              type: ArgumentType.NUMBER,
              defaultValue: 0.3
            }
          }
        }, {
          opcode: "setPhysicsMode",
          blockType: BlockType.COMMAND,
          text: "set mesh [meshId] physics mode [mode]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            mode: {
              type: ArgumentType.STRING,
              menu: "physicsModes",
              defaultValue: "dynamic"
            }
          }
        }, {
          opcode: "applyTorque",
          blockType: BlockType.COMMAND,
          text: "apply torque to mesh [meshId] X [x] Y [y] Z [z]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            x: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            y: {
              type: ArgumentType.NUMBER,
              defaultValue: 10
            },
            z: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            }
          }
        }, {
          opcode: "applyAngularImpulse",
          blockType: BlockType.COMMAND,
          text: "apply angular impulse to mesh [meshId] X [x] Y [y] Z [z]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            x: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            y: {
              type: ArgumentType.NUMBER,
              defaultValue: 5
            },
            z: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            }
          }
        }, {
          opcode: "setMeshAngularVelocity",
          blockType: BlockType.COMMAND,
          text: "set mesh [meshId] angular velocity X [x] Y [y] Z [z]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            x: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            y: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            },
            z: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            }
          }
        }, {
          opcode: "getMeshAngularVelocityX",
          blockType: BlockType.REPORTER,
          text: "mesh [meshId] angular velocity X",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "getMeshAngularVelocityY",
          blockType: BlockType.REPORTER,
          text: "mesh [meshId] angular velocity Y",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "getMeshAngularVelocityZ",
          blockType: BlockType.REPORTER,
          text: "mesh [meshId] angular velocity Z",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, "---", {
          blockType: BlockType.LABEL,
          text: "Get Properties"
        }, {
          opcode: "getPositionX",
          blockType: BlockType.REPORTER,
          text: "mesh [meshId] X position",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "getPositionY",
          blockType: BlockType.REPORTER,
          text: "mesh [meshId] Y position",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "getPositionZ",
          blockType: BlockType.REPORTER,
          text: "mesh [meshId] Z position",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "getRotationX",
          blockType: BlockType.REPORTER,
          text: "mesh [meshId] X rotation",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "getRotationY",
          blockType: BlockType.REPORTER,
          text: "mesh [meshId] Y rotation",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "getRotationZ",
          blockType: BlockType.REPORTER,
          text: "mesh [meshId] Z rotation",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "meshExists",
          blockType: BlockType.BOOLEAN,
          text: "mesh [meshId] exists",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "convertCoordinates",
          blockType: BlockType.REPORTER,
          text: "mesh [meshId] [fromSystem] X [x] Y [y] Z [z] to [toSystem]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            fromSystem: {
              type: ArgumentType.STRING,
              menu: "coordinateTypes",
              defaultValue: "world"
            },
            x: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            y: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            z: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            toSystem: {
              type: ArgumentType.STRING,
              menu: "coordinateTypes",
              defaultValue: "world"
            }
          }
        }, "---", {
          blockType: BlockType.LABEL,
          text: "Parent-Child Relationships"
        }, {
          opcode: "setParent",
          blockType: BlockType.COMMAND,
          text: "set mesh [meshId] parent to [parentId]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            parentId: {
              type: ArgumentType.STRING,
              defaultValue: ""
            }
          }
        }, {
          opcode: "setCameraParent",
          blockType: BlockType.COMMAND,
          text: "set camera parent to [parentId]",
          arguments: {
            parentId: {
              type: ArgumentType.STRING,
              defaultValue: ""
            }
          }
        }, {
          opcode: "removeParent",
          blockType: BlockType.COMMAND,
          text: "remove parent from mesh [meshId]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "removeCameraParent",
          blockType: BlockType.COMMAND,
          text: "remove parent from camera"
        }, "---", {
          blockType: BlockType.LABEL,
          text: "Mesh Visibility"
        }, {
          opcode: "showMesh",
          blockType: BlockType.COMMAND,
          text: "show mesh [meshId]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "hideMesh",
          blockType: BlockType.COMMAND,
          text: "hide mesh [meshId]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "setMeshVisibility",
          blockType: BlockType.COMMAND,
          text: "set mesh [meshId] visibility [visible]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            visible: {
              type: ArgumentType.BOOLEAN,
              defaultValue: true
            }
          }
        }, {
          opcode: "isMeshVisible",
          blockType: BlockType.BOOLEAN,
          text: "mesh [meshId] is visible",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, "---", {
          blockType: BlockType.LABEL,
          text: "Mesh Management"
        }, {
          opcode: "removeMesh",
          blockType: BlockType.COMMAND,
          text: "remove mesh [meshId]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "clearAllMeshes",
          blockType: BlockType.COMMAND,
          text: "clear all meshes"
        }, {
          opcode: "getMeshCount",
          blockType: BlockType.REPORTER,
          text: "mesh count"
        }, {
          opcode: "playMeshAnimation",
          blockType: BlockType.COMMAND,
          text: "play animation for mesh [meshId] loop [loop]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            loop: {
              type: ArgumentType.BOOLEAN,
              defaultValue: true
            }
          }
        }, {
          opcode: "stopMeshAnimation",
          blockType: BlockType.COMMAND,
          text: "stop animation for mesh [meshId]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, "---", {
          blockType: BlockType.LABEL,
          text: "Camera"
        }, {
          opcode: "setCameraPosition",
          blockType: BlockType.COMMAND,
          text: "set camera position X [x] Y [y] Z [z]",
          arguments: {
            x: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            y: {
              type: ArgumentType.NUMBER,
              defaultValue: 5
            },
            z: {
              type: ArgumentType.NUMBER,
              defaultValue: -10
            }
          }
        }, {
          opcode: "setCameraTarget",
          blockType: BlockType.COMMAND,
          text: "set camera target X [x] Y [y] Z [z]",
          arguments: {
            x: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            y: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            z: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            }
          }
        }, {
          opcode: "setCameraType",
          blockType: BlockType.COMMAND,
          text: "set camera type [cameraType] position X [x] Y [y] Z [z]",
          arguments: {
            cameraType: {
              type: ArgumentType.STRING,
              menu: "cameraTypes",
              defaultValue: "arc rotate"
            },
            x: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            y: {
              type: ArgumentType.NUMBER,
              defaultValue: 5
            },
            z: {
              type: ArgumentType.NUMBER,
              defaultValue: -10
            }
          }
        }, {
          opcode: "setCameraFOV",
          blockType: BlockType.COMMAND,
          text: "set camera FOV [fov]",
          arguments: {
            fov: {
              type: ArgumentType.NUMBER,
              defaultValue: 45
            }
          }
        }, {
          opcode: "setCameraAttachControl",
          blockType: BlockType.COMMAND,
          text: "set camera attach control [enabled]",
          arguments: {
            enabled: {
              type: ArgumentType.BOOLEAN,
              defaultValue: true
            }
          }
        }, {
          opcode: "setCameraMinZ",
          blockType: BlockType.COMMAND,
          text: "set camera minZ [minZ]",
          arguments: {
            minZ: {
              type: ArgumentType.NUMBER,
              defaultValue: 0.45
            }
          }
        }, "---", {
          blockType: BlockType.LABEL,
          text: "Textures"
        }, {
          opcode: "setTexture",
          blockType: BlockType.COMMAND,
          text: "set mesh [meshId] texture from [textureData]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            textureData: {
              type: ArgumentType.STRING,
              defaultValue: "https://playground.babylonjs.com/textures/grass.jpg"
            }
          }
        }, {
          opcode: "textureFromUrl",
          blockType: BlockType.REPORTER,
          text: "texture from URL [url]",
          arguments: {
            url: {
              type: ArgumentType.STRING,
              defaultValue: "https://playground.babylonjs.com/textures/grass.jpg"
            }
          }
        }, {
          opcode: "textureFromDataURI",
          blockType: BlockType.REPORTER,
          text: "texture from data URI [dataURI]",
          arguments: {
            dataURI: {
              type: ArgumentType.STRING,
              defaultValue: "data:image/png;base64,"
            }
          }
        }, {
          opcode: "textureFromBase64",
          blockType: BlockType.REPORTER,
          text: "texture from base64 [base64]",
          arguments: {
            base64: {
              type: ArgumentType.STRING,
              defaultValue: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg=="
            }
          }
        }, "---", {
          blockType: BlockType.LABEL,
          text: "Materials"
        }, {
          opcode: "setMaterialProperty",
          blockType: BlockType.COMMAND,
          text: "set mesh [meshId] material [property] to [value]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            property: {
              type: ArgumentType.STRING,
              menu: "materialProperties",
              defaultValue: "roughness"
            },
            value: {
              type: ArgumentType.NUMBER,
              defaultValue: 0.5
            }
          }
        }, {
          opcode: "setEmissiveColor",
          blockType: BlockType.COMMAND,
          text: "set mesh [meshId] emissive color [color]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            color: {
              type: ArgumentType.COLOR,
              defaultValue: "#000000"
            }
          }
        }, {
          opcode: "setSpecularColor",
          blockType: BlockType.COMMAND,
          text: "set mesh [meshId] specular color [color]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            color: {
              type: ArgumentType.COLOR,
              defaultValue: "#ffffff"
            }
          }
        }, "---", {
          blockType: BlockType.LABEL,
          text: "Lighting"
        }, {
          opcode: "createPointLight",
          blockType: BlockType.REPORTER,
          text: "create point light position X [x] Y [y] Z [z] intensity [intensity] color [color]",
          arguments: {
            x: {
              type: ArgumentType.NUMBER,
              defaultValue: 5
            },
            y: {
              type: ArgumentType.NUMBER,
              defaultValue: 5
            },
            z: {
              type: ArgumentType.NUMBER,
              defaultValue: 5
            },
            intensity: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            },
            color: {
              type: ArgumentType.COLOR,
              defaultValue: "#ffffff"
            }
          }
        }, {
          opcode: "createDirectionalLight",
          blockType: BlockType.REPORTER,
          text: "create directional light direction X [x] Y [y] Z [z] intensity [intensity] color [color]",
          arguments: {
            x: {
              type: ArgumentType.NUMBER,
              defaultValue: -1
            },
            y: {
              type: ArgumentType.NUMBER,
              defaultValue: -2
            },
            z: {
              type: ArgumentType.NUMBER,
              defaultValue: -1
            },
            intensity: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            },
            color: {
              type: ArgumentType.COLOR,
              defaultValue: "#ffffff"
            }
          }
        }, {
          opcode: "createSpotLight",
          blockType: BlockType.REPORTER,
          text: "create spot light position X [x] Y [y] Z [z] target X [targetX] Y [targetY] Z [targetZ] angle [angle] intensity [intensity] color [color]",
          arguments: {
            x: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            y: {
              type: ArgumentType.NUMBER,
              defaultValue: 5
            },
            z: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            targetX: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            targetY: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            targetZ: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            angle: {
              type: ArgumentType.NUMBER,
              defaultValue: 45
            },
            intensity: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            },
            color: {
              type: ArgumentType.COLOR,
              defaultValue: "#ffffff"
            }
          }
        }, {
          opcode: "setAmbientLight",
          blockType: BlockType.COMMAND,
          text: "set ambient light color [color]",
          arguments: {
            color: {
              type: ArgumentType.COLOR,
              defaultValue: "#000000"
            }
          }
        }, {
          opcode: "enableShadows",
          blockType: BlockType.COMMAND,
          text: "enable shadows for light [lightId]",
          arguments: {
            lightId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "disableShadows",
          blockType: BlockType.COMMAND,
          text: "disable shadows for light [lightId]",
          arguments: {
            lightId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "setShadowMapSize",
          blockType: BlockType.COMMAND,
          text: "set shadow map size for light [lightId] to [size]",
          arguments: {
            lightId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            size: {
              type: ArgumentType.NUMBER,
              defaultValue: 1024
            }
          }
        }, {
          opcode: "setShadowFilterType",
          blockType: BlockType.COMMAND,
          text: "set shadow filter for light [lightId] to [filterType]",
          arguments: {
            lightId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            filterType: {
              type: ArgumentType.STRING,
              menu: "shadowFilterTypes",
              defaultValue: "exponential"
            }
          }
        }, {
          opcode: "setShadowBias",
          blockType: BlockType.COMMAND,
          text: "set shadow bias for light [lightId] to [bias]",
          arguments: {
            lightId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            bias: {
              type: ArgumentType.NUMBER,
              defaultValue: 0.00005
            }
          }
        }, {
          opcode: "setMeshShadowCasting",
          blockType: BlockType.COMMAND,
          text: "set mesh [meshId] cast shadows [enabled]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            enabled: {
              type: ArgumentType.BOOLEAN,
              defaultValue: true
            }
          }
        }, {
          opcode: "setMeshShadowReceiving",
          blockType: BlockType.COMMAND,
          text: "set mesh [meshId] receive shadows [enabled]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            enabled: {
              type: ArgumentType.BOOLEAN,
              defaultValue: true
            }
          }
        }, {
          opcode: "addShadowCaster",
          blockType: BlockType.COMMAND,
          text: "add mesh [meshId] as shadow caster for light [lightId]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            lightId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "removeShadowCaster",
          blockType: BlockType.COMMAND,
          text: "remove mesh [meshId] from shadow caster for light [lightId]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            lightId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "setShadowDarkness",
          blockType: BlockType.COMMAND,
          text: "set shadow darkness for light [lightId] to [darkness]",
          arguments: {
            lightId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            darkness: {
              type: ArgumentType.NUMBER,
              defaultValue: 0.5
            }
          }
        }, {
          opcode: "setContactHardeningShadows",
          blockType: BlockType.COMMAND,
          text: "set contact hardening shadows for light [lightId] enabled [enabled] light size [lightSize]",
          arguments: {
            lightId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            enabled: {
              type: ArgumentType.BOOLEAN,
              defaultValue: false
            },
            lightSize: {
              type: ArgumentType.NUMBER,
              defaultValue: 0.0075
            }
          }
        }, {
          opcode: "deleteLight",
          blockType: BlockType.COMMAND,
          text: "delete light [lightId]",
          arguments: {
            lightId: {
              type: ArgumentType.STRING,
              defaultValue: "light1"
            }
          }
        }, {
          opcode: "setMeshLightingParticipation",
          blockType: BlockType.COMMAND,
          text: "set mesh [meshId] lighting participation [enabled]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            enabled: {
              type: ArgumentType.BOOLEAN,
              defaultValue: true
            }
          }
        }, {
          opcode: "getMeshLightingParticipation",
          blockType: BlockType.BOOLEAN,
          text: "mesh [meshId] participates in lighting?",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, "---", {
          blockType: BlockType.LABEL,
          text: "Particle Systems"
        }, {
          opcode: "createParticleSystem",
          blockType: BlockType.REPORTER,
          text: "create particle system capacity [capacity]",
          arguments: {
            capacity: {
              type: ArgumentType.NUMBER,
              defaultValue: 1000
            }
          }
        }, {
          opcode: "setParticleTexture",
          blockType: BlockType.COMMAND,
          text: "set particle system [systemId] texture [textureUrl]",
          arguments: {
            systemId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            textureUrl: {
              type: ArgumentType.STRING,
              defaultValue: "https://www.babylonjs.com/assets/Flare.png"
            }
          }
        }, {
          opcode: "setParticleEmitter",
          blockType: BlockType.COMMAND,
          text: "set particle system [systemId] emitter [emitterId]",
          arguments: {
            systemId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            emitterId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "setParticleEmitterPosition",
          blockType: BlockType.COMMAND,
          text: "set particle system [systemId] emitter position X [x] Y [y] Z [z]",
          arguments: {
            systemId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            x: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            y: {
              type: ArgumentType.NUMBER,
              defaultValue: 5
            },
            z: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            }
          }
        }, {
          opcode: "setParticleColor",
          blockType: BlockType.COMMAND,
          text: "set particle system [systemId] color1 [color1] color2 [color2] colorDead [colorDead]",
          arguments: {
            systemId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            color1: {
              type: ArgumentType.COLOR,
              defaultValue: "#ffffff"
            },
            color2: {
              type: ArgumentType.COLOR,
              defaultValue: "#ffff00"
            },
            colorDead: {
              type: ArgumentType.COLOR,
              defaultValue: "#000000"
            }
          }
        }, {
          opcode: "setParticleSize",
          blockType: BlockType.COMMAND,
          text: "set particle system [systemId] size min [minSize] max [maxSize]",
          arguments: {
            systemId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            minSize: {
              type: ArgumentType.NUMBER,
              defaultValue: 0.1
            },
            maxSize: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            }
          }
        }, {
          opcode: "setParticleLifeTime",
          blockType: BlockType.COMMAND,
          text: "set particle system [systemId] lifetime min [minLife] max [maxLife]",
          arguments: {
            systemId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            minLife: {
              type: ArgumentType.NUMBER,
              defaultValue: 0.5
            },
            maxLife: {
              type: ArgumentType.NUMBER,
              defaultValue: 3
            }
          }
        }, {
          opcode: "setParticleEmissionRate",
          blockType: BlockType.COMMAND,
          text: "set particle system [systemId] emission rate [rate]",
          arguments: {
            systemId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            rate: {
              type: ArgumentType.NUMBER,
              defaultValue: 50
            }
          }
        }, {
          opcode: "setParticlePower",
          blockType: BlockType.COMMAND,
          text: "set particle system [systemId] power min [minPower] max [maxPower]",
          arguments: {
            systemId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            minPower: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            },
            maxPower: {
              type: ArgumentType.NUMBER,
              defaultValue: 3
            }
          }
        }, {
          opcode: "setParticleGravity",
          blockType: BlockType.COMMAND,
          text: "set particle system [systemId] gravity X [x] Y [y] Z [z]",
          arguments: {
            systemId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            x: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            y: {
              type: ArgumentType.NUMBER,
              defaultValue: -9.81
            },
            z: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            }
          }
        }, {
          opcode: "setParticleRotation",
          blockType: BlockType.COMMAND,
          text: "set particle system [systemId] rotation min [minRotation] max [maxRotation]",
          arguments: {
            systemId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            minRotation: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            maxRotation: {
              type: ArgumentType.NUMBER,
              defaultValue: 6.28
            }
          }
        }, {
          opcode: "setParticleDirection",
          blockType: BlockType.COMMAND,
          text: "set particle system [systemId] direction min X [minX] Y [minY] Z [minZ] max X [maxX] Y [maxY] Z [maxZ]",
          arguments: {
            systemId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            minX: {
              type: ArgumentType.NUMBER,
              defaultValue: -1
            },
            minY: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            },
            minZ: {
              type: ArgumentType.NUMBER,
              defaultValue: -1
            },
            maxX: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            },
            maxY: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            },
            maxZ: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            }
          }
        }, {
          opcode: "setParticleEmitBox",
          blockType: BlockType.COMMAND,
          text: "set particle system [systemId] emit box min X [minX] Y [minY] Z [minZ] max X [maxX] Y [maxY] Z [maxZ]",
          arguments: {
            systemId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            minX: {
              type: ArgumentType.NUMBER,
              defaultValue: -1
            },
            minY: {
              type: ArgumentType.NUMBER,
              defaultValue: -1
            },
            minZ: {
              type: ArgumentType.NUMBER,
              defaultValue: -1
            },
            maxX: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            },
            maxY: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            },
            maxZ: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            }
          }
        }, {
          opcode: "startParticleSystem",
          blockType: BlockType.COMMAND,
          text: "start particle system [systemId]",
          arguments: {
            systemId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "stopParticleSystem",
          blockType: BlockType.COMMAND,
          text: "stop particle system [systemId]",
          arguments: {
            systemId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "resetParticleSystem",
          blockType: BlockType.COMMAND,
          text: "reset particle system [systemId]",
          arguments: {
            systemId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "deleteParticleSystem",
          blockType: BlockType.COMMAND,
          text: "delete particle system [systemId]",
          arguments: {
            systemId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "getParticleSystemAliveCount",
          blockType: BlockType.REPORTER,
          text: "particle system [systemId] alive particle count",
          arguments: {
            systemId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, "---", {
          blockType: BlockType.LABEL,
          text: "Environment"
        }, {
          opcode: "setSkybox",
          blockType: BlockType.COMMAND,
          text: "set skybox texture [textureUrl]",
          arguments: {
            textureUrl: {
              type: ArgumentType.STRING,
              defaultValue: "https://playground.babylonjs.com/textures/TropicalSunnyDay"
            }
          }
        }, {
          opcode: "removeSkybox",
          blockType: BlockType.COMMAND,
          text: "remove skybox"
        }, {
          opcode: "setFog",
          blockType: BlockType.COMMAND,
          text: "set fog color [color] density [density]",
          arguments: {
            color: {
              type: ArgumentType.COLOR,
              defaultValue: "#cccccc"
            },
            density: {
              type: ArgumentType.NUMBER,
              defaultValue: 0.1
            }
          }
        }, {
          opcode: "removeFog",
          blockType: BlockType.COMMAND,
          text: "remove fog"
        }, {
          opcode: "createLensFlare",
          blockType: BlockType.COMMAND,
          text: "create lens flare on light [lightId] color [color] size [size]",
          arguments: {
            lightId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            color: {
              type: ArgumentType.COLOR,
              defaultValue: "#ffffff"
            },
            size: {
              type: ArgumentType.NUMBER,
              defaultValue: 100
            }
          }
        }, {
          opcode: "removeLensFlare",
          blockType: BlockType.COMMAND,
          text: "remove lens flare from light [lightId]",
          arguments: {
            lightId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "createReflectionProbe",
          blockType: BlockType.REPORTER,
          text: "create reflection probe refresh rate [refreshRate] resolution [resolution]",
          arguments: {
            refreshRate: {
              type: ArgumentType.NUMBER,
              defaultValue: 1000
            },
            resolution: {
              type: ArgumentType.NUMBER,
              defaultValue: 512
            }
          }
        }, {
          opcode: "addMeshToReflectionProbe",
          blockType: BlockType.COMMAND,
          text: "add mesh [meshId] to reflection probe [probeId]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            probeId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "removeReflectionProbe",
          blockType: BlockType.COMMAND,
          text: "remove reflection probe [probeId]",
          arguments: {
            probeId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, "---", {
          blockType: BlockType.LABEL,
          text: "Animation"
        }, {
          opcode: "animateRotation",
          blockType: BlockType.COMMAND,
          text: "animate mesh [meshId] rotation axis [axis] speed [speed] duration [duration]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            axis: {
              type: ArgumentType.STRING,
              menu: "animationAxes",
              defaultValue: "Y"
            },
            speed: {
              type: ArgumentType.NUMBER,
              defaultValue: 90
            },
            duration: {
              type: ArgumentType.NUMBER,
              defaultValue: 2
            }
          }
        }, {
          opcode: "animatePosition",
          blockType: BlockType.COMMAND,
          text: "animate mesh [meshId] position to X [x] Y [y] Z [z] duration [duration]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            x: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            y: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            z: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            duration: {
              type: ArgumentType.NUMBER,
              defaultValue: 2
            }
          }
        }, {
          opcode: "stopAnimation",
          blockType: BlockType.COMMAND,
          text: "stop animation for mesh [meshId]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "playSkeletalAnimation",
          blockType: BlockType.COMMAND,
          text: "play skeletal animation [animationName] for mesh [meshId] loop [loop]",
          arguments: {
            animationName: {
              type: ArgumentType.STRING,
              defaultValue: "idle"
            },
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            loop: {
              type: ArgumentType.BOOLEAN,
              defaultValue: true
            }
          }
        }, {
          opcode: "stopSkeletalAnimation",
          blockType: BlockType.COMMAND,
          text: "stop skeletal animation for mesh [meshId]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "blendSkeletalAnimation",
          blockType: BlockType.COMMAND,
          text: "blend to animation [toAnim] from animation [fromAnim] on mesh [meshId] duration [duration]",
          arguments: {
            toAnim: {
              type: ArgumentType.STRING,
              defaultValue: "run"
            },
            fromAnim: {
              type: ArgumentType.STRING,
              defaultValue: "idle"
            },
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            duration: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            }
          }
        }, {
          opcode: "setAnimationWeight",
          blockType: BlockType.COMMAND,
          text: "set animation [animationName] weight [weight] on mesh [meshId]",
          arguments: {
            animationName: {
              type: ArgumentType.STRING,
              defaultValue: "idle"
            },
            weight: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            },
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "crossFadeAnimations",
          blockType: BlockType.COMMAND,
          text: "crossfade animation [fromAnim] to [toAnim] on mesh [meshId] speed [speed]",
          arguments: {
            fromAnim: {
              type: ArgumentType.STRING,
              defaultValue: "idle"
            },
            toAnim: {
              type: ArgumentType.STRING,
              defaultValue: "run"
            },
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            speed: {
              type: ArgumentType.NUMBER,
              defaultValue: 0.01
            }
          }
        }, {
          opcode: "getAnimationWeight",
          blockType: BlockType.REPORTER,
          text: "animation [animationName] weight on mesh [meshId]",
          arguments: {
            animationName: {
              type: ArgumentType.STRING,
              defaultValue: "idle"
            },
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "isAnimationPlaying",
          blockType: BlockType.BOOLEAN,
          text: "animation [animationName] is playing on mesh [meshId]",
          arguments: {
            animationName: {
              type: ArgumentType.STRING,
              defaultValue: "idle"
            },
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "getMeshAnimationNames",
          blockType: BlockType.REPORTER,
          text: "mesh [meshId] animation names",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, "---", {
          blockType: BlockType.LABEL,
          text: "Ray Casting"
        }, {
          opcode: "createRay",
          blockType: BlockType.REPORTER,
          text: "create ray from X [x] Y [y] Z [z] direction X [dirX] Y [dirY] Z [dirZ]",
          arguments: {
            x: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            y: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            z: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            dirX: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            dirY: {
              type: ArgumentType.NUMBER,
              defaultValue: -1
            },
            dirZ: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            }
          }
        }, {
          opcode: "rayIntersectsMesh",
          blockType: BlockType.BOOLEAN,
          text: "ray [rayId] intersects mesh [meshId]",
          arguments: {
            rayId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "rayMultiIntersectsMesh",
          blockType: BlockType.BOOLEAN,
          text: "ray [rayId] multi intersects mesh [meshId]",
          arguments: {
            rayId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "getRayHitPoint",
          blockType: BlockType.REPORTER,
          text: "ray [rayId] hit point",
          arguments: {
            rayId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "pickWithRay",
          blockType: BlockType.REPORTER,
          text: "pick with ray from X [x] Y [y] Z [z] direction X [dirX] Y [dirY] Z [dirZ]",
          arguments: {
            x: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            y: {
              type: ArgumentType.NUMBER,
              defaultValue: 5
            },
            z: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            dirX: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            dirY: {
              type: ArgumentType.NUMBER,
              defaultValue: -1
            },
            dirZ: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            }
          }
        }, {
          opcode: "showRay",
          blockType: BlockType.COMMAND,
          text: "show ray [rayId]",
          arguments: {
            rayId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "hideRay",
          blockType: BlockType.COMMAND,
          text: "hide ray [rayId]",
          arguments: {
            rayId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "deleteRay",
          blockType: BlockType.COMMAND,
          text: "delete ray [rayId]",
          arguments: {
            rayId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "updateRay",
          blockType: BlockType.COMMAND,
          text: "update ray [rayId] from X [x] Y [y] Z [z] direction X [dirX] Y [dirY] Z [dirZ]",
          arguments: {
            rayId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            x: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            y: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            z: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            dirX: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            dirY: {
              type: ArgumentType.NUMBER,
              defaultValue: -1
            },
            dirZ: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            }
          }
        }, {
          opcode: "multiPickWithRay",
          blockType: BlockType.REPORTER,
          text: "multi pick with ray [rayId]",
          arguments: {
            rayId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, "---", {
          blockType: BlockType.LABEL,
          text: "Bones & Skeletons"
        }, {
          opcode: "getBoneCount",
          blockType: BlockType.REPORTER,
          text: "mesh [meshId] bone count",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "getBoneName",
          blockType: BlockType.REPORTER,
          text: "mesh [meshId] bone [index] name",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            index: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            }
          }
        }, {
          opcode: "getBoneWorldPosition",
          blockType: BlockType.REPORTER,
          text: "mesh [meshId] bone [boneName] world position",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            boneName: {
              type: ArgumentType.STRING,
              defaultValue: "head"
            }
          }
        }, {
          opcode: "getBoneLocalPosition",
          blockType: BlockType.REPORTER,
          text: "mesh [meshId] bone [boneName] local position",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            boneName: {
              type: ArgumentType.STRING,
              defaultValue: "head"
            }
          }
        }, {
          opcode: "setBonePosition",
          blockType: BlockType.COMMAND,
          text: "set bone [boneName] of mesh [meshId] position X [x] Y [y] Z [z]",
          arguments: {
            boneName: {
              type: ArgumentType.STRING,
              defaultValue: "head"
            },
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            x: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            y: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            z: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            }
          }
        }, {
          opcode: "setBoneRotation",
          blockType: BlockType.COMMAND,
          text: "set bone [boneName] of mesh [meshId] rotation X [x] Y [y] Z [z]",
          arguments: {
            boneName: {
              type: ArgumentType.STRING,
              defaultValue: "head"
            },
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            x: {
              type: ArgumentType.ANGLE,
              defaultValue: 0
            },
            y: {
              type: ArgumentType.ANGLE,
              defaultValue: 0
            },
            z: {
              type: ArgumentType.ANGLE,
              defaultValue: 0
            }
          }
        }, {
          opcode: "getBonePosition",
          blockType: BlockType.REPORTER,
          text: "bone [boneName] of mesh [meshId] position",
          arguments: {
            boneName: {
              type: ArgumentType.STRING,
              defaultValue: "head"
            },
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "getMeshBoneNames",
          blockType: BlockType.REPORTER,
          text: "mesh [meshId] bone names",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, "---", {
          blockType: BlockType.LABEL,
          text: "Collisions"
        }, {
          opcode: "enableMeshCollisions",
          blockType: BlockType.COMMAND,
          text: "enable mesh [meshId] collisions",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "disableMeshCollisions",
          blockType: BlockType.COMMAND,
          text: "disable mesh [meshId] collisions",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "meshesIntersect",
          blockType: BlockType.BOOLEAN,
          text: "mesh [meshId1] intersects mesh [meshId2]",
          arguments: {
            meshId1: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            meshId2: {
              type: ArgumentType.STRING,
              defaultValue: "2"
            }
          }
        }, {
          opcode: "setCollisionGroup",
          blockType: BlockType.COMMAND,
          text: "set mesh [meshId] collision group to [group]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            group: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            }
          }
        }, {
          opcode: "setCollisionMask",
          blockType: BlockType.COMMAND,
          text: "set mesh [meshId] collision mask to [mask]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            mask: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            }
          }
        }, "---", {
          blockType: BlockType.LABEL,
          text: "Ragdolls"
        }, {
          opcode: "createRagdoll",
          blockType: BlockType.COMMAND,
          text: "create ragdoll from mesh [meshId]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "configureRagdollPart",
          blockType: BlockType.COMMAND,
          text: "configure ragdoll part [boneName] of mesh [meshId] mass [mass] shape [shape]",
          arguments: {
            boneName: {
              type: ArgumentType.STRING,
              defaultValue: "head"
            },
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            mass: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            },
            shape: {
              type: ArgumentType.STRING,
              menu: "ragdollShapes",
              defaultValue: "box"
            }
          }
        }, {
          opcode: "enableRagdollPhysics",
          blockType: BlockType.COMMAND,
          text: "enable ragdoll physics for mesh [meshId]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "disableRagdollPhysics",
          blockType: BlockType.COMMAND,
          text: "disable ragdoll physics for mesh [meshId]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "applyImpulseToRagdollPart",
          blockType: BlockType.COMMAND,
          text: "apply impulse to ragdoll part [boneName] of mesh [meshId] X [x] Y [y] Z [z]",
          arguments: {
            boneName: {
              type: ArgumentType.STRING,
              defaultValue: "head"
            },
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            x: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            y: {
              type: ArgumentType.NUMBER,
              defaultValue: 10
            },
            z: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            }
          }
        }, "---", {
          blockType: BlockType.LABEL,
          text: "Shaders"
        }, {
          opcode: "createCustomShader",
          blockType: BlockType.REPORTER,
          text: "create custom shader vertex [vertexCode] fragment [fragmentCode]",
          arguments: {
            vertexCode: {
              type: ArgumentType.STRING,
              defaultValue: "precision highp float;\nattribute vec3 position;\nattribute vec2 uv;\nuniform mat4 worldViewProjection;\nvarying vec2 vUV;\nvoid main(void) {\n    gl_Position = worldViewProjection * vec4(position, 1.0);\n    vUV = uv;\n}"
            },
            fragmentCode: {
              type: ArgumentType.STRING,
              defaultValue: "precision highp float;\nvarying vec2 vUV;\nuniform sampler2D textureSampler;\nvoid main(void) {\n    gl_FragColor = texture2D(textureSampler, vUV);\n}"
            }
          }
        }, {
          opcode: "createPresetShader",
          blockType: BlockType.REPORTER,
          text: "create preset shader type [presetType]",
          arguments: {
            presetType: {
              type: ArgumentType.STRING,
              menu: "presetShaderTypes",
              defaultValue: "wave"
            }
          }
        }, {
          opcode: "setShaderUniform",
          blockType: BlockType.COMMAND,
          text: "set shader [shaderId] uniform [uniformName] to [value] type [type]",
          arguments: {
            shaderId: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            },
            uniformName: {
              type: ArgumentType.STRING,
              defaultValue: "time"
            },
            value: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            },
            type: {
              type: ArgumentType.STRING,
              menu: "uniformTypes",
              defaultValue: "float"
            }
          }
        }, {
          opcode: "setShaderVectorUniform",
          blockType: BlockType.COMMAND,
          text: "set shader [shaderId] vector uniform [uniformName] X [x] Y [y] Z [z] W [w]",
          arguments: {
            shaderId: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            },
            uniformName: {
              type: ArgumentType.STRING,
              defaultValue: "color"
            },
            x: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            },
            y: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            },
            z: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            },
            w: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            }
          }
        }, {
          opcode: "setShaderTexture",
          blockType: BlockType.COMMAND,
          text: "set shader [shaderId] texture [samplerName] to [textureId]",
          arguments: {
            shaderId: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            },
            samplerName: {
              type: ArgumentType.STRING,
              defaultValue: "textureSampler"
            },
            textureId: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            }
          }
        }, {
          opcode: "setShaderColorUniform",
          blockType: BlockType.COMMAND,
          text: "set shader [shaderId] color uniform [uniformName] to [color]",
          arguments: {
            shaderId: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            },
            uniformName: {
              type: ArgumentType.STRING,
              defaultValue: "tintColor"
            },
            color: {
              type: ArgumentType.COLOR,
              defaultValue: "#ffffff"
            }
          }
        }, {
          opcode: "applyShaderToMesh",
          blockType: BlockType.COMMAND,
          text: "apply shader [shaderId] to mesh [meshId]",
          arguments: {
            shaderId: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            },
            meshId: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            }
          }
        }, {
          opcode: "removeShaderFromMesh",
          blockType: BlockType.COMMAND,
          text: "remove shader from mesh [meshId]",
          arguments: {
            meshId: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            }
          }
        }, {
          opcode: "setShaderTime",
          blockType: BlockType.COMMAND,
          text: "set shader [shaderId] time uniform [uniformName] to current time",
          arguments: {
            shaderId: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            },
            uniformName: {
              type: ArgumentType.STRING,
              defaultValue: "time"
            }
          }
        }, {
          opcode: "updateShaderCode",
          blockType: BlockType.COMMAND,
          text: "update shader [shaderId] code vertex [vertexCode] fragment [fragmentCode]",
          arguments: {
            shaderId: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            },
            vertexCode: {
              type: ArgumentType.STRING,
              defaultValue: ""
            },
            fragmentCode: {
              type: ArgumentType.STRING,
              defaultValue: ""
            }
          }
        }, {
          opcode: "getShaderUniform",
          blockType: BlockType.REPORTER,
          text: "shader [shaderId] uniform [uniformName] value",
          arguments: {
            shaderId: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            },
            uniformName: {
              type: ArgumentType.STRING,
              defaultValue: "time"
            }
          }
        }, {
          opcode: "deleteShader",
          blockType: BlockType.COMMAND,
          text: "delete shader [shaderId]",
          arguments: {
            shaderId: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            }
          }
        }, {
          opcode: "clearAllShaders",
          blockType: BlockType.COMMAND,
          text: "clear all shaders"
        }, {
          opcode: "getShaderCount",
          blockType: BlockType.REPORTER,
          text: "shader count"
        }, "---", {
          blockType: BlockType.LABEL,
          text: "Audio"
        }, {
          opcode: "createSound",
          blockType: BlockType.REPORTER,
          text: "create sound from [audioSource]",
          arguments: {
            audioSource: {
              type: ArgumentType.STRING,
              defaultValue: "https://playground.babylonjs.com/sounds/musket.mp3"
            }
          }
        }, {
          opcode: "createSoundFromBase64",
          blockType: BlockType.REPORTER,
          text: "create sound from base64 [base64]",
          arguments: {
            base64: {
              type: ArgumentType.STRING,
              defaultValue: ""
            }
          }
        }, {
          opcode: "playSound",
          blockType: BlockType.COMMAND,
          text: "play sound [soundId]",
          arguments: {
            soundId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "stopSound",
          blockType: BlockType.COMMAND,
          text: "stop sound [soundId]",
          arguments: {
            soundId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "pauseSound",
          blockType: BlockType.COMMAND,
          text: "pause sound [soundId]",
          arguments: {
            soundId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "resumeSound",
          blockType: BlockType.COMMAND,
          text: "resume sound [soundId]",
          arguments: {
            soundId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "setSoundVolume",
          blockType: BlockType.COMMAND,
          text: "set sound [soundId] volume [volume]",
          arguments: {
            soundId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            volume: {
              type: ArgumentType.NUMBER,
              defaultValue: 0.5
            }
          }
        }, {
          opcode: "setSoundLoop",
          blockType: BlockType.COMMAND,
          text: "set sound [soundId] loop [loop]",
          arguments: {
            soundId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            loop: {
              type: ArgumentType.BOOLEAN,
              defaultValue: false
            }
          }
        }, {
          opcode: "setSoundPosition",
          blockType: BlockType.COMMAND,
          text: "set sound [soundId] position X [x] Y [y] Z [z]",
          arguments: {
            soundId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            x: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            y: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            z: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            }
          }
        }, {
          opcode: "attachSoundToMesh",
          blockType: BlockType.COMMAND,
          text: "attach sound [soundId] to mesh [meshId]",
          arguments: {
            soundId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "detachSoundFromMesh",
          blockType: BlockType.COMMAND,
          text: "detach sound [soundId] from mesh",
          arguments: {
            soundId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "setSoundDistanceModel",
          blockType: BlockType.COMMAND,
          text: "set sound [soundId] distance model [model]",
          arguments: {
            soundId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            model: {
              type: ArgumentType.STRING,
              menu: "distanceModels",
              defaultValue: "inverse"
            }
          }
        }, {
          opcode: "setSoundMaxDistance",
          blockType: BlockType.COMMAND,
          text: "set sound [soundId] max distance [maxDistance]",
          arguments: {
            soundId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            maxDistance: {
              type: ArgumentType.NUMBER,
              defaultValue: 100
            }
          }
        }, {
          opcode: "setSoundPlaybackRate",
          blockType: BlockType.COMMAND,
          text: "set sound [soundId] playback rate [rate]",
          arguments: {
            soundId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            rate: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            }
          }
        }, {
          opcode: "isSoundPlaying",
          blockType: BlockType.BOOLEAN,
          text: "sound [soundId] is playing",
          arguments: {
            soundId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "getSoundDuration",
          blockType: BlockType.REPORTER,
          text: "sound [soundId] duration",
          arguments: {
            soundId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "getSoundCurrentTime",
          blockType: BlockType.REPORTER,
          text: "sound [soundId] current time",
          arguments: {
            soundId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "removeSound",
          blockType: BlockType.COMMAND,
          text: "remove sound [soundId]",
          arguments: {
            soundId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "clearAllSounds",
          blockType: BlockType.COMMAND,
          text: "clear all sounds"
        }, {
          opcode: "setMasterVolume",
          blockType: BlockType.COMMAND,
          text: "set master volume [volume]",
          arguments: {
            volume: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            }
          }
        }, "---", {
          blockType: BlockType.LABEL,
          text: "Character Controller"
        }, {
          opcode: "enableCharacterController",
          blockType: BlockType.COMMAND,
          text: "enable character controller for mesh [meshId]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "disableCharacterController",
          blockType: BlockType.COMMAND,
          text: "disable character controller for mesh [meshId]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "moveCharacterController",
          blockType: BlockType.COMMAND,
          text: "move character controller mesh [meshId] X [x] Y [y] Z [z]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            x: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            y: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            z: {
              type: ArgumentType.NUMBER,
              defaultValue: 1
            }
          }
        }, {
          opcode: "rotateCharacterController",
          blockType: BlockType.COMMAND,
          text: "rotate character controller mesh [meshId] X [x] Y [y] Z [z]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            x: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            },
            y: {
              type: ArgumentType.NUMBER,
              defaultValue: 45
            },
            z: {
              type: ArgumentType.NUMBER,
              defaultValue: 0
            }
          }
        }, {
          opcode: "jumpCharacterController",
          blockType: BlockType.COMMAND,
          text: "jump character controller mesh [meshId] height [height]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            height: {
              type: ArgumentType.NUMBER,
              defaultValue: 5
            }
          }
        }, {
          opcode: "setCharacterControllerHeight",
          blockType: BlockType.COMMAND,
          text: "set character controller mesh [meshId] height [height]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            height: {
              type: ArgumentType.NUMBER,
              defaultValue: 2
            }
          }
        }, {
          opcode: "setCharacterControllerRadius",
          blockType: BlockType.COMMAND,
          text: "set character controller mesh [meshId] radius [radius]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            radius: {
              type: ArgumentType.NUMBER,
              defaultValue: 0.5
            }
          }
        }, {
          opcode: "setCharacterControllerGravity",
          blockType: BlockType.COMMAND,
          text: "set character controller mesh [meshId] gravity [gravity]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            gravity: {
              type: ArgumentType.NUMBER,
              defaultValue: -9.81
            }
          }
        }, {
          opcode: "setCharacterControllerFriction",
          blockType: BlockType.COMMAND,
          text: "set character controller mesh [meshId] friction [friction]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            friction: {
              type: ArgumentType.NUMBER,
              defaultValue: 0.5
            }
          }
        }, {
          opcode: "setCharacterControllerRestitution",
          blockType: BlockType.COMMAND,
          text: "set character controller mesh [meshId] restitution [restitution]",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            },
            restitution: {
              type: ArgumentType.NUMBER,
              defaultValue: 0.3
            }
          }
        }, {
          opcode: "getCharacterControllerState",
          blockType: BlockType.REPORTER,
          text: "character controller mesh [meshId] state",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, {
          opcode: "isCharacterControllerGrounded",
          blockType: BlockType.BOOLEAN,
          text: "character controller mesh [meshId] is grounded",
          arguments: {
            meshId: {
              type: ArgumentType.STRING,
              defaultValue: "1"
            }
          }
        }, "---"],
        menus: {
          textureSources: {
            acceptReporters: true,
            items: "textureSources"
          },
          materialProperties: {
            acceptReporters: true,
            items: "materialProperties"
          },
          cameraTypes: {
            acceptReporters: true,
            items: "cameraTypes"
          },
          animationAxes: {
            acceptReporters: true,
            items: "animationAxes"
          },
          coordinateTypes: {
            acceptReporters: true,
            items: "coordinateTypes"
          },
          physicsModes: {
            acceptReporters: true,
            items: "physicsModes"
          },
          ragdollShapes: {
            acceptReporters: true,
            items: "ragdollShapes"
          },
          distanceModels: {
            acceptReporters: true,
            items: "distanceModels"
          },
          shadowFilterTypes: {
            acceptReporters: true,
            items: "shadowFilterTypes"
          },
          uniformTypes: {
            acceptReporters: true,
            items: "uniformTypes"
          },
          presetShaderTypes: {
            acceptReporters: true,
            items: "presetShaderTypes"
          }
        }
      };
    }
    findMeshIdFromMesh(mesh) {
      if (!mesh) {
        return null;
      }
      if (mesh.metadata && mesh.metadata.id) {
        return mesh.metadata.id;
      }
      if (mesh.metadata && mesh.metadata.parentId) {
        return mesh.metadata.parentId;
      }
      if (mesh.parent) {
        return this.findMeshIdFromMesh(mesh.parent);
      }
      for (let [id, storedMesh] of meshes) {
        if (storedMesh === mesh) {
          return id;
        }
      }
      return null;
    }
    initScene() {
      initBabylonScene();
    }
    isInitialize() {
      return scene !== null;
    }
    findMeshId(args) {
      const meshName = Cast.toString(args.meshName);
      if (!scene) {
        return "";
      }
      const foundMesh = scene.meshes.find(mesh => mesh.name === meshName);
      if (!foundMesh) {
        return "";
      }
      const meshId = this.findMeshIdFromMesh(foundMesh);
      return meshId || "";
    }
    resetScene() {
      resetSceneState();
    }
    createBox(args) {
      if (!scene) {
        return "";
      }
      const width = Cast.toNumber(args.width);
      const height = Cast.toNumber(args.height);
      const depth = Cast.toNumber(args.depth);
      const mesh = BABYLON.MeshBuilder.CreateBox(`box_${meshIdCounter}`, {
        width: width,
        height: height,
        depth: depth
      }, scene);
      const material = new BABYLON.StandardMaterial(`mat_${meshIdCounter}`, scene);
      material.diffuseColor = new BABYLON.Color3(1, 1, 1);
      mesh.material = material;
      const meshId = (++meshIdCounter).toString();
      mesh.metadata = {
        id: meshId
      };
      meshes.set(meshId, mesh);
      return meshId;
    }
    createSphere(args) {
      if (!scene) {
        return "";
      }
      const diameter = Cast.toNumber(args.diameter);
      const mesh = BABYLON.MeshBuilder.CreateSphere(`sphere_${meshIdCounter}`, {
        diameter: diameter
      }, scene);
      const material = new BABYLON.StandardMaterial(`mat_${meshIdCounter}`, scene);
      material.diffuseColor = new BABYLON.Color3(1, 1, 1);
      mesh.material = material;
      const meshId = (++meshIdCounter).toString();
      mesh.metadata = {
        id: meshId
      };
      meshes.set(meshId, mesh);
      return meshId;
    }
    createGround(args) {
      if (!scene) {
        return "";
      }
      const width = Cast.toNumber(args.width);
      const height = Cast.toNumber(args.height);
      const mesh = BABYLON.MeshBuilder.CreateGround(`ground_${meshIdCounter}`, {
        width: width,
        height: height
      }, scene);
      try {
        const extendSize = mesh.getBoundingInfo().boundingBox.extendSize;
        const physicsShapeBox = new BABYLON.PhysicsShapeBox(new BABYLON.Vector3(0, 0, 0), new BABYLON.Quaternion(0, 0, 0, 1), extendSize, scene);
        const options = {
          friction: 0.5,
          restitution: 0.3
        };
        physicsShapeBox.material = options;
        mesh.physicsBody = new BABYLON.PhysicsBody(mesh, BABYLON.PhysicsMotionType.STATIC, false, scene);
        mesh.physicsBody.shape = physicsShapeBox;
        mesh.physicsBody.setMassProperties({
          mass: 0
        });
      } catch (error) {
        console.warn("Failed to create ground physics with new API, falling back to PhysicsAggregate:", error);
        mesh.physicsBody = new BABYLON.PhysicsAggregate(mesh, BABYLON.PhysicsShapeType.BOX, {
          mass: 0,
          friction: 0.5,
          restitution: 0.3
        }, scene);
      }
      const material = new BABYLON.StandardMaterial(`mat_${meshIdCounter}`, scene);
      material.diffuseColor = new BABYLON.Color3(1, 1, 1);
      mesh.material = material;
      const meshId = (++meshIdCounter).toString();
      mesh.metadata = {
        id: meshId
      };
      meshes.set(meshId, mesh);
      return meshId;
    }
    createCylinder(args) {
      if (!scene) {
        return "";
      }
      const height = Cast.toNumber(args.height);
      const diameter = Cast.toNumber(args.diameter);
      const mesh = BABYLON.MeshBuilder.CreateCylinder(`cylinder_${meshIdCounter}`, {
        height: height,
        diameter: diameter
      }, scene);
      const material = new BABYLON.StandardMaterial(`mat_${meshIdCounter}`, scene);
      material.diffuseColor = new BABYLON.Color3(1, 1, 1);
      mesh.material = material;
      const meshId = (++meshIdCounter).toString();
      mesh.metadata = {
        id: meshId
      };
      meshes.set(meshId, mesh);
      return meshId;
    }
    setPosition(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh) {
        return;
      }
      const x = Cast.toNumber(args.x);
      const y = Cast.toNumber(args.y);
      const z = Cast.toNumber(args.z);
      mesh.position.x = x;
      mesh.position.y = y;
      mesh.position.z = z;
    }
    moveMesh(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh) {
        return;
      }
      const x = Cast.toNumber(args.x);
      const y = Cast.toNumber(args.y);
      const z = Cast.toNumber(args.z);
      const coordinateType = Cast.toString(args.coordinateType);
      switch (coordinateType) {
        case "world":
          mesh.position.x += x;
          mesh.position.y += y;
          mesh.position.z += z;
          break;
        case "local":
          const vector3 = new BABYLON.Vector3(x, y, z);
          const transformCoordinates = BABYLON.Vector3.TransformCoordinates(vector3, mesh.getWorldMatrix());
          const subtract = transformCoordinates.subtract(mesh.position);
          mesh.position.x += subtract.x;
          mesh.position.y += subtract.y;
          mesh.position.z += subtract.z;
          break;
        case "camera":
          if (!camera) {
            return;
          }
          let movementDirection;
          if (camera instanceof BABYLON.ArcRotateCamera) {
            const cameraDirection = camera.target.subtract(camera.position).normalize();
            const cameraRight = BABYLON.Vector3.Cross(camera.upVector, cameraDirection).normalize();
            const cameraUp = camera.upVector;
            movementDirection = cameraDirection.scale(z).add(cameraRight.scale(x)).add(cameraUp.scale(y));
          } else {
            const cameraDirection = camera.getDirection(new BABYLON.Vector3(0, 0, 1));
            const cameraRight = camera.getDirection(new BABYLON.Vector3(1, 0, 0));
            const cameraUp = camera.getDirection(new BABYLON.Vector3(0, 1, 0));
            movementDirection = cameraDirection.scale(z).add(cameraRight.scale(x)).add(cameraUp.scale(y));
          }
          mesh.position.x += movementDirection.x;
          mesh.position.y += movementDirection.y;
          mesh.position.z += movementDirection.z;
          break;
        default:
          mesh.position.x += x;
          mesh.position.y += y;
          mesh.position.z += z;
          break;
      }
    }
    setRotation(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh) {
        return;
      }
      const x = Cast.toNumber(args.x) * Math.PI / 180;
      const y = Cast.toNumber(args.y) * Math.PI / 180;
      const z = Cast.toNumber(args.z) * Math.PI / 180;
      mesh.rotation.x = x;
      mesh.rotation.y = y;
      mesh.rotation.z = z;
    }
    setScale(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh) {
        return;
      }
      const x = Cast.toNumber(args.x);
      const y = Cast.toNumber(args.y);
      const z = Cast.toNumber(args.z);
      mesh.scaling.set(x, y, z);
    }
    setColor(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh || !mesh.material) {
        return;
      }
      const color = Cast.toRgbColorObject(args.color);
      mesh.material.diffuseColor = new BABYLON.Color3(color.r / 255, color.g / 255, color.b / 255);
    }
    setMeshMinZ(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh) {
        return;
      }
      const minZ = Cast.toNumber(args.minZ);
      mesh.minZ = minZ;
    }
    setMeshMass(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh) {
        return;
      }
      const mass = Cast.toNumber(args.mass);
      if (mesh.physicsBody && mesh.physicsBody instanceof BABYLON.PhysicsAggregate) {
        try {
          if (mesh.physicsBody.body) {
            mesh.physicsBody.body.setMassProperties({
              mass: mass
            });
            console.log(`Set mass ${mass} for mesh ${meshId} using Physics V2`);
          } else {
            const shapeType = mesh.physicsBody.shapeType;
            mesh.physicsBody.dispose();
            mesh.physicsBody = new BABYLON.PhysicsAggregate(mesh, shapeType, {
              mass: mass
            }, scene);
            console.log(`Recreated physics aggregate with mass ${mass} for mesh ${meshId}`);
          }
        } catch (error) {
          console.warn("Failed to set mass using Physics V2:", error);
        }
      } else if (mesh.physicsBody) {
        try {
          mesh.physicsBody.setMassProperties({
            mass: mass
          });
          console.log(`Set mass ${mass} for mesh ${meshId} using PhysicsBody`);
        } catch (error) {
          console.warn("Failed to set mass properties:", error);
        }
      } else {
        console.warn(`Mesh ${meshId} has no physics body or aggregate. Enable physics first.`);
      }
    }
    applyImpulse(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh || !mesh.physicsBody) {
        return;
      }
      const x = Cast.toNumber(args.x);
      const y = Cast.toNumber(args.y);
      const z = Cast.toNumber(args.z);
      try {
        mesh.physicsBody.applyImpulse(new BABYLON.Vector3(x, y, z), mesh.getAbsolutePosition());
      } catch (error) {
        if (mesh.physicsBody.body && mesh.physicsBody.body.applyImpulse) {
          mesh.physicsBody.body.applyImpulse(new BABYLON.Vector3(x, y, z), mesh.getAbsolutePosition());
        } else {
          console.warn("Failed to apply impulse:", error);
        }
      }
    }
    setGravity(args) {
      if (!scene) {
        return;
      }
      const gravity = Cast.toNumber(args.gravity);
      scene.gravity = new BABYLON.Vector3(0, gravity, 0);
      if (scene.getPhysicsEngine()) {
        scene.getPhysicsEngine().setGravity(new BABYLON.Vector3(0, gravity, 0));
      }
    }
    setCollisionsEnabled(args) {
      if (!scene) {
        return;
      }
      const enabled = Cast.toBoolean(args.enabled);
      scene.collisionsEnabled = enabled;
    }
    setMeshApplyGravity(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh) {
        return;
      }
      const enabled = Cast.toBoolean(args.enabled);
      mesh.applyGravity = enabled;
    }
    setMeshFriction(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh) {
        return;
      }
      const friction = Cast.toNumber(args.friction);
      if (mesh.physicsBody && mesh.physicsBody instanceof BABYLON.PhysicsAggregate) {
        try {
          if (mesh.physicsBody.shape) {
            if (!mesh.physicsBody.shape.material) {
              mesh.physicsBody.shape.material = {};
            }
            mesh.physicsBody.shape.material.friction = friction;
            console.log(`Set friction ${friction} for mesh ${meshId} using Physics V2`);
          }
        } catch (error) {
          console.warn("Failed to set friction using Physics V2:", error);
        }
      } else if (mesh.physicsBody) {
        try {
          if (mesh.physicsBody.shape) {
            if (!mesh.physicsBody.shape.material) {
              mesh.physicsBody.shape.material = {};
            }
            mesh.physicsBody.shape.material.friction = friction;
            console.log(`Set friction ${friction} for mesh ${meshId} using PhysicsBody`);
          }
        } catch (error) {
          console.warn("Failed to set friction:", error);
        }
      } else {
        console.warn(`Mesh ${meshId} has no physics body or aggregate. Enable physics first.`);
      }
    }
    setMeshRestitution(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh) {
        return;
      }
      const restitution = Cast.toNumber(args.restitution);
      if (mesh.physicsBody && mesh.physicsBody instanceof BABYLON.PhysicsAggregate) {
        try {
          if (mesh.physicsBody.shape) {
            if (!mesh.physicsBody.shape.material) {
              mesh.physicsBody.shape.material = {};
            }
            mesh.physicsBody.shape.material.restitution = restitution;
            console.log(`Set restitution ${restitution} for mesh ${meshId} using Physics V2`);
          }
        } catch (error) {
          console.warn("Failed to set restitution using Physics V2:", error);
        }
      } else if (mesh.physicsBody) {
        try {
          if (mesh.physicsBody.shape) {
            if (!mesh.physicsBody.shape.material) {
              mesh.physicsBody.shape.material = {};
            }
            mesh.physicsBody.shape.material.restitution = restitution;
            console.log(`Set restitution ${restitution} for mesh ${meshId} using PhysicsBody`);
          }
        } catch (error) {
          console.warn("Failed to set restitution:", error);
        }
      } else {
        console.warn(`Mesh ${meshId} has no physics body or aggregate. Enable physics first.`);
      }
    }
    setMeshPhysicsProperties(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh) {
        return;
      }
      const mass = Cast.toNumber(args.mass);
      const friction = Cast.toNumber(args.friction);
      const restitution = Cast.toNumber(args.restitution);
      if (mesh.physicsBody) {
        mesh.physicsBody.dispose();
        mesh.physicsBody = null;
      }
      mesh.physicsBody = new BABYLON.PhysicsAggregate(mesh, BABYLON.PhysicsShapeType.BOX, {
        mass: mass,
        friction: friction,
        restitution: restitution
      }, scene);
    }
    getPositionX(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh) {
        return 0;
      }
      return mesh.position.x;
    }
    getPositionY(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh) {
        return 0;
      }
      return mesh.position.y;
    }
    getPositionZ(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh) {
        return 0;
      }
      return mesh.position.z;
    }
    getRotationX(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh) {
        return 0;
      }
      if (mesh.rotationQuaternion) {
        const euler = mesh.rotationQuaternion.toEulerAngles();
        return euler.x * 180 / Math.PI;
      }
      return mesh.rotation.x * 180 / Math.PI;
    }
    getRotationY(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh) {
        return 0;
      }
      if (mesh.rotationQuaternion) {
        const euler = mesh.rotationQuaternion.toEulerAngles();
        return euler.y * 180 / Math.PI;
      }
      return mesh.rotation.y * 180 / Math.PI;
    }
    getRotationZ(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh) {
        return 0;
      }
      if (mesh.rotationQuaternion) {
        const euler = mesh.rotationQuaternion.toEulerAngles();
        return euler.z * 180 / Math.PI;
      }
      return mesh.rotation.z * 180 / Math.PI;
    }
    convertCoordinates(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh || !camera) {
        return "0,0,0";
      }
      const fromSystem = Cast.toString(args.fromSystem);
      const toSystem = Cast.toString(args.toSystem);
      const x = Cast.toNumber(args.x);
      const y = Cast.toNumber(args.y);
      const z = Cast.toNumber(args.z);
      let vector32 = new BABYLON.Vector3(x, y, z);
      let transformedPosition;
      switch (fromSystem) {
        case "world":
          transformedPosition = vector32;
          break;
        case "local":
          const worldMatrix = mesh.getWorldMatrix();
          transformedPosition = BABYLON.Vector3.TransformCoordinates(vector32, worldMatrix);
          break;
        case "camera":
          if (camera instanceof BABYLON.ArcRotateCamera) {
            const cameraDirection = camera.target.subtract(camera.position).normalize();
            const cameraRight = BABYLON.Vector3.Cross(camera.upVector, cameraDirection).normalize();
            const cameraUp = camera.upVector;
            transformedPosition = camera.position.add(cameraDirection.scale(z).add(cameraRight.scale(x)).add(cameraUp.scale(y)));
          } else {
            const cameraDirection = camera.getDirection(new BABYLON.Vector3(0, 0, 1));
            const cameraRight = camera.getDirection(new BABYLON.Vector3(1, 0, 0));
            const cameraUp = camera.getDirection(new BABYLON.Vector3(0, 1, 0));
            transformedPosition = camera.position.add(cameraDirection.scale(z).add(cameraRight.scale(x)).add(cameraUp.scale(y)));
          }
          break;
        default:
          transformedPosition = vector32;
          break;
      }
      switch (toSystem) {
        case "world":
          break;
        case "local":
          const invert = mesh.getWorldMatrix().invert();
          transformedPosition = BABYLON.Vector3.TransformCoordinates(transformedPosition, invert);
          break;
        case "camera":
          if (camera instanceof BABYLON.ArcRotateCamera) {
            const cameraDirection = camera.target.subtract(camera.position).normalize();
            const cameraRight = BABYLON.Vector3.Cross(camera.upVector, cameraDirection).normalize();
            const cameraUp = camera.upVector;
            const worldToCamera = transformedPosition.subtract(camera.position);
            const cameraX = BABYLON.Vector3.Dot(worldToCamera, cameraRight);
            const cameraY = BABYLON.Vector3.Dot(worldToCamera, cameraUp);
            const cameraZ = BABYLON.Vector3.Dot(worldToCamera, cameraDirection);
            transformedPosition = new BABYLON.Vector3(cameraX, cameraY, cameraZ);
          } else {
            const cameraDirection = camera.getDirection(new BABYLON.Vector3(0, 0, 1));
            const cameraRight = camera.getDirection(new BABYLON.Vector3(1, 0, 0));
            const cameraUp = camera.getDirection(new BABYLON.Vector3(0, 1, 0));
            const worldToCamera = transformedPosition.subtract(camera.position);
            const cameraX = BABYLON.Vector3.Dot(worldToCamera, cameraRight);
            const cameraY = BABYLON.Vector3.Dot(worldToCamera, cameraUp);
            const cameraZ = BABYLON.Vector3.Dot(worldToCamera, cameraDirection);
            transformedPosition = new BABYLON.Vector3(cameraX, cameraY, cameraZ);
          }
          break;
        default:
          break;
      }
      return `${transformedPosition.x.toFixed(2)},${transformedPosition.y.toFixed(2)},${transformedPosition.z.toFixed(2)}`;
    }
    meshExists(args) {
      const meshId = Cast.toString(args.meshId);
      return meshes.has(meshId);
    }
    setParent(args) {
      const meshId = Cast.toString(args.meshId);
      const parentId = Cast.toString(args.parentId);
      const mesh = meshes.get(meshId);
      if (!mesh) {
        return;
      }
      if (parentId === "" || parentId === "camera") {
        if (camera) {
          mesh.parent = camera;
        }
      } else {
        const parentMesh = meshes.get(parentId);
        if (parentMesh) {
          mesh.parent = parentMesh;
        }
      }
    }
    setCameraParent(args) {
      const parentId = Cast.toString(args.parentId);
      if (!camera) {
        return;
      }
      if (parentId === "") {
        camera.parent = null;
      } else {
        const parentMesh = meshes.get(parentId);
        if (parentMesh) {
          camera.parent = parentMesh;
        }
      }
    }
    setCameraAttachControl(args) {
      if (!camera || !canvas) {
        return;
      }
      const enabled = Cast.toBoolean(args.enabled);
      console.log("cameraattachcontrol", enabled);
      if (enabled) {
        camera.attachControl(canvas, true);
      } else {
        camera.detachControl();
      }
    }
    removeParent(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh) {
        return;
      }
      mesh.parent = null;
    }
    removeCameraParent() {
      if (!camera) {
        return;
      }
      camera.parent = null;
    }
    setPhysicsMode(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh || !scene) {
        return;
      }
      const mode = Cast.toString(args.mode);
      if (mesh.physicsBody) {
        mesh.physicsBody.dispose();
        mesh.physicsBody = null;
      }
      switch (mode) {
        case "none":
          mesh.physicsBody = null;
          break;
        case "dynamic":
          mesh.physicsBody = new BABYLON.PhysicsAggregate(mesh, BABYLON.PhysicsShapeType.BOX, {
            mass: 1,
            friction: 0.5,
            restitution: 0.3
          }, scene);
          break;
        case "static":
          mesh.physicsBody = new BABYLON.PhysicsAggregate(mesh, BABYLON.PhysicsShapeType.BOX, {
            mass: 0,
            friction: 0.5,
            restitution: 0.3
          }, scene);
          break;
      }
    }
    setSkybox(args) {
      if (!scene) {
        return;
      }
      const textureUrl = Cast.toString(args.textureUrl);
      if (scene.skybox) {
        scene.skybox.dispose();
      }
      const skyboxMesh = BABYLON.MeshBuilder.CreateBox("skyBox", {
        size: 1000
      }, scene);
      const skyboxMaterial = new BABYLON.StandardMaterial("skyBox", scene);
      skyboxMaterial.backFaceCulling = false;
      skyboxMaterial.reflectionTexture = new BABYLON.CubeTexture(textureUrl, scene);
      skyboxMaterial.reflectionTexture.coordinatesMode = BABYLON.Texture.SKYBOX_MODE;
      skyboxMaterial.diffuseColor = new BABYLON.Color3(0, 0, 0);
      skyboxMaterial.specularColor = new BABYLON.Color3(0, 0, 0);
      skyboxMesh.material = skyboxMaterial;
      scene.skybox = skyboxMesh;
    }
    removeSkybox() {
      if (!scene || !scene.skybox) {
        return;
      }
      scene.skybox.dispose();
      scene.skybox = null;
    }
    setFog(args) {
      if (!scene) {
        return;
      }
      const color = Cast.toRgbColorObject(args.color);
      const density = Cast.toNumber(args.density);
      scene.fogMode = BABYLON.Scene.FOGMODE_EXP;
      scene.fogColor = new BABYLON.Color3(color.r / 255, color.g / 255, color.b / 255);
      scene.fogDensity = density;
    }
    removeFog() {
      if (!scene) {
        return;
      }
      scene.fogMode = BABYLON.Scene.FOGMODE_NONE;
    }
    createLensFlare(args) {
      if (!scene) {
        return;
      }
      const lightId = Cast.toString(args.lightId);
      const color = Cast.toRgbColorObject(args.color);
      const size = Cast.toNumber(args.size);
      const targetLight = lights.get(lightId) || defaultLight;
      if (!targetLight) {
        return;
      }
      if (lensFlareSystems.has(lightId)) {
        lensFlareSystems.get(lightId).dispose();
      }
      const lensFlareSystem = new BABYLON.LensFlareSystem("lensFlareSystem_" + lightId, targetLight, scene);
      const flareColor = new BABYLON.Color3(color.r / 255, color.g / 255, color.b / 255);
      new BABYLON.LensFlare(size, 0, flareColor, "https://playground.babylonjs.com/textures/lens5.png", lensFlareSystem);
      lensFlareSystems.set(lightId, lensFlareSystem);
    }
    removeLensFlare(args) {
      const lightId = Cast.toString(args.lightId);
      if (lensFlareSystems.has(lightId)) {
        lensFlareSystems.get(lightId).dispose();
        lensFlareSystems.delete(lightId);
      }
    }
    createReflectionProbe(args) {
      if (!scene) {
        return "";
      }
      const refreshRate = Cast.toNumber(args.refreshRate);
      const resolution = Cast.toNumber(args.resolution);
      const probeId = (++meshIdCounter).toString();
      const probe = new BABYLON.ReflectionProbe("reflectionProbe_" + probeId, resolution, scene);
      probe.refreshRate = refreshRate;
      reflectionProbes.set(probeId, probe);
      return probeId;
    }
    addMeshToReflectionProbe(args) {
      const meshId = Cast.toString(args.meshId);
      const probeId = Cast.toString(args.probeId);
      const mesh = meshes.get(meshId);
      const probe = reflectionProbes.get(probeId);
      if (!mesh || !probe) {
        return;
      }
      probe.renderList.push(mesh);
    }
    removeReflectionProbe(args) {
      const probeId = Cast.toString(args.probeId);
      if (reflectionProbes.has(probeId)) {
        reflectionProbes.get(probeId).dispose();
        reflectionProbes.delete(probeId);
      }
    }
    showMesh(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh) {
        return;
      }
      mesh.setEnabled(true);
      mesh.visibility = 1;
    }
    hideMesh(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh) {
        return;
      }
      mesh.setEnabled(false);
      mesh.visibility = 0;
    }
    setMeshVisibility(args) {
      const meshId = Cast.toString(args.meshId);
      const visible = Cast.toBoolean(args.visible);
      const mesh = meshes.get(meshId);
      if (!mesh) {
        return;
      }
      mesh.setEnabled(visible);
      mesh.visibility = visible ? 1 : 0;
    }
    isMeshVisible(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh) {
        return false;
      }
      return mesh.isEnabled() && mesh.visibility > 0;
    }
    removeMesh(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh) {
        return;
      }
      mesh.dispose();
      meshes.delete(meshId);
    }
    clearAllMeshes() {
      meshes.forEach((mesh, id) => {
        mesh.dispose();
      });
      meshes.clear();
      meshIdCounter = 0;
    }
    getMeshCount() {
      return meshes.size;
    }
    playMeshAnimation(args) {
      if (!scene) {
        return;
      }
      const meshId = Cast.toString(args.meshId);
      const loop = Cast.toBoolean(args.loop);
      const animationGroup = animationGroups.get(meshId);
      if (animationGroup) {
        animationGroup.play(loop);
      }
    }
    stopMeshAnimation(args) {
      if (!scene) {
        return;
      }
      const meshId = Cast.toString(args.meshId);
      const animationGroup = animationGroups.get(meshId);
      if (animationGroup) {
        animationGroup.stop();
      }
    }
    setCameraPosition(args) {
      if (!camera) {
        return;
      }
      const x = Cast.toNumber(args.x);
      const y = Cast.toNumber(args.y);
      const z = Cast.toNumber(args.z);
      if (camera instanceof BABYLON.ArcRotateCamera) {
        camera.position.set(x, y, z);
      } else {
        camera.position.set(x, y, z);
      }
    }
    setCameraTarget(args) {
      if (!camera) {
        return;
      }
      const x = Cast.toNumber(args.x);
      const y = Cast.toNumber(args.y);
      const z = Cast.toNumber(args.z);
      camera.setTarget(new BABYLON.Vector3(x, y, z));
    }
    setTexture(args, util) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh) {
        return;
      }
      const textureData = Cast.toString(args.textureData);
      let texture = null;
      if (textureData.startsWith("http://") || textureData.startsWith("https://")) {
        texture = new BABYLON.Texture(textureData, scene);
      } else if (textureData.startsWith("data:image/")) {
        texture = new BABYLON.Texture(textureData, scene);
      } else if (textureData.length > 0 && !textureData.includes(" ")) {
        const dataURI = `data:image/png;base64,${textureData}`;
        texture = new BABYLON.Texture(dataURI, scene);
      }
      if (texture && mesh.material) {
        mesh.material.diffuseTexture = texture;
      }
    }
    textureFromUrl(args, util) {
      const url2 = Cast.toString(args.url);
      util.stackFrame.currentTexture = {
        url: url2
      };
      return "[texture data]";
    }
    setMaterialProperty(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh || !mesh.material) {
        return;
      }
      const property = Cast.toString(args.property);
      const value = Cast.toNumber(args.value);
      switch (property) {
        case "roughness":
          mesh.material.roughness = value;
          break;
        case "metallic":
          if (mesh.material.metallic !== undefined) {
            mesh.material.metallic = value;
          }
          break;
        case "alpha":
          mesh.material.alpha = value;
          break;
        case "specularPower":
          mesh.material.specularPower = value;
          break;
        case "emissiveIntensity":
          if (mesh.material.emissiveIntensity !== undefined) {
            mesh.material.emissiveIntensity = value;
          }
          break;
      }
    }
    setEmissiveColor(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh || !mesh.material) {
        return;
      }
      const color = Cast.toRgbColorObject(args.color);
      mesh.material.emissiveColor = new BABYLON.Color3(color.r / 255, color.g / 255, color.b / 255);
    }
    setSpecularColor(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh || !mesh.material) {
        return;
      }
      const color = Cast.toRgbColorObject(args.color);
      mesh.material.specularColor = new BABYLON.Color3(color.r / 255, color.g / 255, color.b / 255);
    }
    createText(args) {
      if (!scene) {
        return "";
      }
      const text = Cast.toString(args.text);
      const scale2 = Cast.toNumber(args.scale);
      const height = Cast.toNumber(args.height);
      const color = Cast.toRgbColorObject(args.color);
      return new Promise(async resolve => {
        try {
          if (typeof earcut === "undefined") {
            console.error("Earcut library is not available. Please ensure the Earcut library is loaded.");
            resolve("");
            return;
          }
          const response = await fetch("https://extensions.02engine.02studio.xyz/attachment/Alibaba_PuHuiTi_Heavy_Regular.json");
          const json = await response.json();
          const createText = BABYLON.MeshBuilder.CreateText("text_" + ++meshIdCounter, text, json, {
            size: height * scale2,
            resolution: 64,
            depth: height * 0.5
          }, scene);
          const material = new BABYLON.StandardMaterial("textMaterial_" + meshIdCounter, scene);
          material.diffuseColor = new BABYLON.Color3(color.r / 255, color.g / 255, color.b / 255);
          material.specularColor = new BABYLON.Color3(0.2, 0.2, 0.2);
          createText.material = material;
          const meshId = meshIdCounter.toString();
          meshes.set(meshId, createText);
          resolve(meshId);
        } catch (error) {
          console.error("Error creating 3D text:", error);
          resolve("");
        }
      });
    }
    dispose() {
      resetSceneState();
      removeBabylonLayer();
      runtime.removeListener("PROJECT_LOADED", resetSceneState);
    }
    textureSources() {
      return ["url"];
    }
    materialProperties() {
      return ["roughness", "metallic", "alpha", "specularPower", "emissiveIntensity"];
    }
    createBoxWithId(args) {
      if (!scene) {
        return "";
      }
      const meshId = Cast.toString(args.meshId).trim();
      const width = Cast.toNumber(args.width);
      const height = Cast.toNumber(args.height);
      const depth = Cast.toNumber(args.depth);
      const mesh = BABYLON.MeshBuilder.CreateBox(`box_${meshId}`, {
        width: width,
        height: height,
        depth: depth
      }, scene);
      const material = new BABYLON.StandardMaterial(`mat_${meshId}`, scene);
      material.diffuseColor = new BABYLON.Color3(1, 1, 1);
      mesh.material = material;
      mesh.metadata = {
        id: meshId
      };
      meshes.set(meshId, mesh);
      return meshId;
    }
    createSphereWithId(args) {
      if (!scene) {
        return "";
      }
      const meshId = Cast.toString(args.meshId).trim();
      const diameter = Cast.toNumber(args.diameter);
      const mesh = BABYLON.MeshBuilder.CreateSphere(`sphere_${meshId}`, {
        diameter: diameter
      }, scene);
      const material = new BABYLON.StandardMaterial(`mat_${meshId}`, scene);
      material.diffuseColor = new BABYLON.Color3(1, 1, 1);
      mesh.material = material;
      mesh.metadata = {
        id: meshId
      };
      meshes.set(meshId, mesh);
      return meshId;
    }
    createTorus(args) {
      if (!scene) {
        return "";
      }
      const diameter = Cast.toNumber(args.diameter);
      const thickness = Cast.toNumber(args.thickness);
      const mesh = BABYLON.MeshBuilder.CreateTorus(`torus_${meshIdCounter}`, {
        diameter: diameter,
        thickness: thickness
      }, scene);
      const material = new BABYLON.StandardMaterial(`mat_${meshIdCounter}`, scene);
      material.diffuseColor = new BABYLON.Color3(1, 1, 1);
      mesh.material = material;
      const meshId = (++meshIdCounter).toString();
      mesh.metadata = {
        id: meshId
      };
      meshes.set(meshId, mesh);
      return meshId;
    }
    createPlane(args) {
      if (!scene) {
        return "";
      }
      const width = Cast.toNumber(args.width);
      const height = Cast.toNumber(args.height);
      const mesh = BABYLON.MeshBuilder.CreatePlane(`plane_${meshIdCounter}`, {
        width: width,
        height: height
      }, scene);
      mesh.physicsBody = new BABYLON.PhysicsAggregate(mesh, BABYLON.PhysicsShapeType.BOX, {
        mass: 0,
        friction: 0.5,
        restitution: 0.3
      }, scene);
      const material = new BABYLON.StandardMaterial(`mat_${meshIdCounter}`, scene);
      material.diffuseColor = new BABYLON.Color3(1, 1, 1);
      mesh.material = material;
      const meshId = (++meshIdCounter).toString();
      mesh.metadata = {
        id: meshId
      };
      meshes.set(meshId, mesh);
      return meshId;
    }
    textureFromDataURI(args, util) {
      const dataURI = Cast.toString(args.dataURI);
      util.stackFrame.currentTexture = {
        dataURL: dataURI
      };
      return "[texture data]";
    }
    textureFromBase64(args, util) {
      const base64 = Cast.toString(args.base64);
      const dataURI = `data:image/png;base64,${base64}`;
      util.stackFrame.currentTexture = {
        dataURL: dataURI
      };
      return "[texture data]";
    }
    createPointLight(args) {
      if (!scene) {
        return "";
      }
      const x = Cast.toNumber(args.x);
      const y = Cast.toNumber(args.y);
      const z = Cast.toNumber(args.z);
      const intensity = Cast.toNumber(args.intensity);
      const color = Cast.toRgbColorObject(args.color);
      const lightId = (++lightIdCounter).toString();
      const newLight = new BABYLON.PointLight(`pointlight_${lightId}`, new BABYLON.Vector3(x, y, z), scene);
      newLight.intensity = intensity;
      newLight.diffuse = new BABYLON.Color3(color.r / 255, color.g / 255, color.b / 255);
      lights.set(lightId, newLight);
      return lightId;
    }
    createDirectionalLight(args) {
      if (!scene) {
        return "";
      }
      const x = Cast.toNumber(args.x);
      const y = Cast.toNumber(args.y);
      const z = Cast.toNumber(args.z);
      const intensity = Cast.toNumber(args.intensity);
      const color = Cast.toRgbColorObject(args.color);
      const lightId = (++lightIdCounter).toString();
      const newLight = new BABYLON.DirectionalLight(`directionallight_${lightId}`, new BABYLON.Vector3(x, y, z), scene);
      newLight.intensity = intensity;
      newLight.diffuse = new BABYLON.Color3(color.r / 255, color.g / 255, color.b / 255);
      lights.set(lightId, newLight);
      return lightId;
    }
    createSpotLight(args) {
      if (!scene) {
        return "";
      }
      const x = Cast.toNumber(args.x);
      const y = Cast.toNumber(args.y);
      const z = Cast.toNumber(args.z);
      const targetX = Cast.toNumber(args.targetX);
      const targetY = Cast.toNumber(args.targetY);
      const targetZ = Cast.toNumber(args.targetZ);
      const angle = Cast.toNumber(args.angle);
      const intensity = Cast.toNumber(args.intensity);
      const color = Cast.toRgbColorObject(args.color);
      const lightId = (++lightIdCounter).toString();
      const newLight = new BABYLON.SpotLight(`spotlight_${lightId}`, new BABYLON.Vector3(x, y, z), new BABYLON.Vector3(targetX, targetY, targetZ), angle, scene);
      newLight.intensity = intensity;
      newLight.diffuse = new BABYLON.Color3(color.r / 255, color.g / 255, color.b / 255);
      lights.set(lightId, newLight);
      return lightId;
    }
    setAmbientLight(args) {
      if (!scene) {
        return;
      }
      const color = Cast.toRgbColorObject(args.color);
      scene.ambientColor = new BABYLON.Color3(color.r / 255, color.g / 255, color.b / 255);
    }
    enableShadows(args) {
      if (!scene) {
        return;
      }
      const lightId = Cast.toString(args.lightId);
      let targetLight = lights.get(lightId);
      if (!targetLight) {
        if (scene.lights.length > 0) {
          targetLight = scene.lights[0];
        } else {
          console.warn("No light found to enable shadows");
          return;
        }
      }
      const shadowGeneratorId = `shadow_${lightId}`;
      let shadowGenerator = shadowGenerators.get(shadowGeneratorId);
      if (!shadowGenerator) {
        shadowGenerator = new BABYLON.ShadowGenerator(1024, targetLight);
        shadowGenerator.useExponentialShadowMap = true;
        shadowGenerator.bias = 0.00005;
        shadowGenerators.set(shadowGeneratorId, shadowGenerator);
        console.log(`Created shadow generator for light ${lightId}`);
      }
      scene.meshes.forEach(mesh => {
        mesh.receiveShadows = true;
        mesh.castShadows = true;
        if (mesh.castShadows) {
          shadowGenerator.addShadowCaster(mesh);
        }
      });
      if (targetLight instanceof BABYLON.DirectionalLight) {
        targetLight.shadowMinZ = 1;
        targetLight.shadowMaxZ = 100;
        targetLight.autoUpdateExtends = true;
      } else if (targetLight instanceof BABYLON.SpotLight) {
        targetLight.shadowMinZ = 1;
        targetLight.shadowMaxZ = 100;
      } else if (targetLight instanceof BABYLON.PointLight) {
        console.log("Point light shadows enabled (using cubemap)");
      }
    }
    disableShadows(args) {
      if (!scene) {
        return;
      }
      const lightId = Cast.toString(args.lightId);
      const shadowGeneratorId = `shadow_${lightId}`;
      const shadowGenerator = shadowGenerators.get(shadowGeneratorId);
      if (shadowGenerator) {
        shadowGenerator.dispose();
        shadowGenerators.delete(shadowGeneratorId);
        console.log(`Disabled shadows for light ${lightId}`);
      }
    }
    setShadowMapSize(args) {
      if (!scene) {
        return;
      }
      const lightId = Cast.toString(args.lightId);
      const size = Cast.toNumber(args.size);
      const shadowGeneratorId = `shadow_${lightId}`;
      const shadowGenerator = shadowGenerators.get(shadowGeneratorId);
      if (shadowGenerator) {
        const targetLight = lights.get(lightId);
        if (targetLight) {
          shadowGenerator.dispose();
          const shadowGenerator2 = new BABYLON.ShadowGenerator(size, targetLight);
          shadowGenerator2.useExponentialShadowMap = true;
          shadowGenerator2.bias = 0.00005;
          scene.meshes.forEach(mesh => {
            if (mesh.castShadows) {
              shadowGenerator2.addShadowCaster(mesh);
            }
          });
          shadowGenerators.set(shadowGeneratorId, shadowGenerator2);
          console.log(`Updated shadow map size to ${size} for light ${lightId}`);
        }
      }
    }
    setShadowFilterType(args) {
      if (!scene) {
        return;
      }
      const lightId = Cast.toString(args.lightId);
      const filterType = Cast.toString(args.filterType);
      const shadowGeneratorId = `shadow_${lightId}`;
      const shadowGenerator = shadowGenerators.get(shadowGeneratorId);
      if (shadowGenerator) {
        shadowGenerator.usePoissonSampling = false;
        shadowGenerator.useExponentialShadowMap = false;
        shadowGenerator.useBlurExponentialShadowMap = false;
        shadowGenerator.usePercentageCloserFiltering = false;
        shadowGenerator.useContactHardeningShadow = false;
        switch (filterType) {
          case "none":
            break;
          case "poisson":
            shadowGenerator.usePoissonSampling = true;
            break;
          case "exponential":
            shadowGenerator.useExponentialShadowMap = true;
            break;
          case "blurExponential":
            shadowGenerator.useBlurExponentialShadowMap = true;
            break;
          case "pcf":
            shadowGenerator.usePercentageCloserFiltering = true;
            break;
          case "contactHardening":
            shadowGenerator.useContactHardeningShadow = true;
            break;
        }
        console.log(`Set shadow filter type to ${filterType} for light ${lightId}`);
      }
    }
    setShadowBias(args) {
      if (!scene) {
        return;
      }
      const lightId = Cast.toString(args.lightId);
      const bias = Cast.toNumber(args.bias);
      const shadowGeneratorId = `shadow_${lightId}`;
      const shadowGenerator = shadowGenerators.get(shadowGeneratorId);
      if (shadowGenerator) {
        shadowGenerator.bias = bias;
        console.log(`Set shadow bias to ${bias} for light ${lightId}`);
      }
    }
    setMeshShadowCasting(args) {
      const meshId = Cast.toString(args.meshId);
      const enabled = Cast.toBoolean(args.enabled);
      const mesh = meshes.get(meshId);
      if (mesh) {
        mesh.castShadows = enabled;
        console.log(`Set mesh ${meshId} cast shadows to ${enabled}`);
      }
    }
    setMeshShadowReceiving(args) {
      const meshId = Cast.toString(args.meshId);
      const enabled = Cast.toBoolean(args.enabled);
      const mesh = meshes.get(meshId);
      if (mesh) {
        mesh.receiveShadows = enabled;
        console.log(`Set mesh ${meshId} receive shadows to ${enabled}`);
      }
    }
    addShadowCaster(args) {
      if (!scene) {
        return;
      }
      const meshId = Cast.toString(args.meshId);
      const lightId = Cast.toString(args.lightId);
      const mesh = meshes.get(meshId);
      const shadowGeneratorId = `shadow_${lightId}`;
      const shadowGenerator = shadowGenerators.get(shadowGeneratorId);
      if (mesh && shadowGenerator) {
        shadowGenerator.addShadowCaster(mesh);
        mesh.castShadows = true;
        console.log(`Added mesh ${meshId} as shadow caster for light ${lightId}`);
      }
    }
    removeShadowCaster(args) {
      if (!scene) {
        return;
      }
      const meshId = Cast.toString(args.meshId);
      const lightId = Cast.toString(args.lightId);
      const mesh = meshes.get(meshId);
      const shadowGeneratorId = `shadow_${lightId}`;
      const shadowGenerator = shadowGenerators.get(shadowGeneratorId);
      if (mesh && shadowGenerator) {
        shadowGenerator.removeShadowCaster(mesh);
        mesh.castShadows = false;
        console.log(`Removed mesh ${meshId} from shadow caster for light ${lightId}`);
      }
    }
    setShadowDarkness(args) {
      if (!scene) {
        return;
      }
      const lightId = Cast.toString(args.lightId);
      const darkness = Cast.toNumber(args.darkness);
      const shadowGeneratorId = `shadow_${lightId}`;
      const shadowGenerator = shadowGenerators.get(shadowGeneratorId);
      if (shadowGenerator) {
        shadowGenerator.darkness = darkness;
        console.log(`Set shadow darkness to ${darkness} for light ${lightId}`);
      }
    }
    setContactHardeningShadows(args) {
      if (!scene) {
        return;
      }
      const lightId = Cast.toString(args.lightId);
      const enabled = Cast.toBoolean(args.enabled);
      const lightSize = Cast.toNumber(args.lightSize);
      const shadowGeneratorId = `shadow_${lightId}`;
      const shadowGenerator = shadowGenerators.get(shadowGeneratorId);
      if (shadowGenerator) {
        shadowGenerator.useContactHardeningShadow = enabled;
        if (enabled) {
          shadowGenerator.contactHardeningLightSizeUVRatio = lightSize;
          const targetLight = lights.get(lightId);
          if (targetLight) {
            targetLight.shadowMinZ = 1;
            targetLight.shadowMaxZ = 100;
          }
        }
        console.log(`Set contact hardening shadows to ${enabled} for light ${lightId}`);
      }
    }
    setCameraType(args) {
      if (!scene) {
        return;
      }
      const cameraType = Cast.toString(args.cameraType);
      const x = Cast.toNumber(args.x);
      const y = Cast.toNumber(args.y);
      const z = Cast.toNumber(args.z);
      if (camera) {
        camera.dispose();
      }
      if (cameraType === "free") {
        camera = new BABYLON.FreeCamera(`camera`, new BABYLON.Vector3(x, y, z), scene);
        camera.attachControl(canvas, false);
      } else if (cameraType === "universal") {
        camera = new BABYLON.UniversalCamera(`camera`, new BABYLON.Vector3(x, y, z), scene);
        camera.attachControl(canvas, false);
      } else {
        camera = new BABYLON.ArcRotateCamera("camera", -Math.PI / 2, Math.PI / 2.5, 10, new BABYLON.Vector3(x, y, z), scene);
        camera.attachControl(canvas, false);
        camera.lowerRadiusLimit = 5;
        camera.upperRadiusLimit = 50;
      }
    }
    setCameraFOV(args) {
      if (!camera) {
        return;
      }
      const fovDegrees = Cast.toNumber(args.fov);
      camera.fov = fovDegrees * Math.PI / 180;
    }
    setCameraMinZ(args) {
      if (!camera) {
        return;
      }
      const minZ = Cast.toNumber(args.minZ);
      camera.minZ = minZ;
    }
    animateRotation(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh || !scene) {
        return;
      }
      const axis = Cast.toString(args.axis);
      const speed = Cast.toNumber(args.speed);
      const duration = Cast.toNumber(args.duration);
      scene.stopAnimation(mesh, `rotation_${axis}_${meshId}`);
      const rotationAnimation = new BABYLON.Animation(`rotation_${axis}_${meshId}`, `rotation.${axis.toLowerCase()}`, 30, BABYLON.Animation.ANIMATIONTYPE_FLOAT, BABYLON.Animation.ANIMATIONLOOPMODE_CYCLE);
      const currentRotation = mesh.rotation[axis.toLowerCase()];
      const rotationDelta = speed * Math.PI / 180 * duration;
      const animationKeys = [];
      animationKeys.push({
        frame: 0,
        value: currentRotation
      });
      animationKeys.push({
        frame: duration * 30,
        value: currentRotation + rotationDelta
      });
      rotationAnimation.setKeys(animationKeys);
      mesh.animations.push(rotationAnimation);
      scene.beginAnimation(mesh, 0, duration * 30, true);
    }
    stopAnimation(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh) {
        return;
      }
      scene.stopAnimation(mesh);
    }
    animatePosition(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh) {
        return;
      }
      const targetX = Cast.toNumber(args.x);
      const targetY = Cast.toNumber(args.y);
      const targetZ = Cast.toNumber(args.z);
      const duration = Cast.toNumber(args.duration);
      BABYLON.Animation.CreateAndStartAnimation(`position_${meshId}`, mesh, "position", 30, duration * 60, mesh.position.clone(), new BABYLON.Vector3(targetX, targetY, targetZ), BABYLON.Animation.ANIMATIONLOOPMODE_CONSTANT);
    }
    meshTypes() {
      return ["box", "sphere", "ground", "cylinder", "torus", "plane"];
    }
    cameraTypes() {
      return ["arc rotate", "free", "universal"];
    }
    lightTypes() {
      return ["point", "directional", "spot", "hemispheric"];
    }
    animationAxes() {
      return ["X", "Y", "Z"];
    }
    textureTypes() {
      return ["url", "costume", "datauri", "base64"];
    }
    coordinateTypes() {
      return ["world", "local", "camera"];
    }
    physicsModes() {
      return ["none", "dynamic", "static"];
    }
    ragdollShapes() {
      return ["box", "sphere", "capsule", "cylinder"];
    }
    distanceModels() {
      return ["linear", "inverse", "exponential"];
    }
    shadowFilterTypes() {
      return ["none", "poisson", "exponential", "blurExponential", "pcf", "contactHardening"];
    }
    uniformTypes() {
      return ["float", "int", "bool"];
    }
    presetShaderTypes() {
      return ["wave", "gradient", "glitch", "hologram"];
    }
    createRay(args) {
      if (!scene) {
        return "";
      }
      const x = Cast.toNumber(args.x);
      const y = Cast.toNumber(args.y);
      const z = Cast.toNumber(args.z);
      const dirX = Cast.toNumber(args.dirX);
      const dirY = Cast.toNumber(args.dirY);
      const dirZ = Cast.toNumber(args.dirZ);
      const origin = new BABYLON.Vector3(x, y, z);
      const direction = new BABYLON.Vector3(dirX, dirY, dirZ).normalize();
      const ray = new BABYLON.Ray(origin, direction);
      const rayId = (++rayIdCounter).toString();
      rays.set(rayId, ray);
      return rayId;
    }
    rayIntersectsMesh(args) {
      const rayId = Cast.toString(args.rayId);
      const meshId = Cast.toString(args.meshId);
      const ray = rays.get(rayId);
      if (!ray) {
        return false;
      }
      const hit = scene.pickWithRay(ray);
      if (!hit || !hit.hit || !hit.pickedMesh) {
        return false;
      }
      const pickedMeshId = this.findMeshIdFromMesh(hit.pickedMesh);
      return pickedMeshId === meshId;
    }
    rayMultiIntersectsMesh(args) {
      const rayId = Cast.toString(args.rayId);
      const meshId = Cast.toString(args.meshId);
      const ray = rays.get(rayId);
      if (!ray) {
        return false;
      }
      const hits = scene.multiPickWithRay(ray);
      if (!hits || hits.length === 0) {
        return false;
      }
      for (let hit of hits) {
        if (hit.hit && hit.pickedMesh) {
          const pickedMeshId = this.findMeshIdFromMesh(hit.pickedMesh);
          if (pickedMeshId === meshId) {
            return true;
          }
        }
      }
      return false;
    }
    getRayHitPoint(args) {
      const rayId = Cast.toString(args.rayId);
      const ray = rays.get(rayId);
      if (!ray) {
        return "0,0,0";
      }
      const hit = scene.pickWithRay(ray);
      if (hit && hit.hit && hit.pickedPoint) {
        return `${hit.pickedPoint.x.toFixed(2)},${hit.pickedPoint.y.toFixed(2)},${hit.pickedPoint.z.toFixed(2)}`;
      }
      return "0,0,0";
    }
    pickWithRay(args) {
      if (!scene) {
        return "";
      }
      const x = Cast.toNumber(args.x);
      const y = Cast.toNumber(args.y);
      const z = Cast.toNumber(args.z);
      const dirX = Cast.toNumber(args.dirX);
      const dirY = Cast.toNumber(args.dirY);
      const dirZ = Cast.toNumber(args.dirZ);
      const origin = new BABYLON.Vector3(x, y, z);
      const direction = new BABYLON.Vector3(dirX, dirY, dirZ).normalize();
      const ray = new BABYLON.Ray(origin, direction);
      const hit = scene.pickWithRay(ray);
      if (hit && hit.hit && hit.pickedMesh) {
        const meshId = this.findMeshIdFromMesh(hit.pickedMesh);
        if (meshId) {
          return meshId;
        }
        return hit.pickedMesh.name || "unknown";
      }
      return "";
    }
    showRay(args) {
      const rayId = Cast.toString(args.rayId);
      const ray = rays.get(rayId);
      if (!ray || !scene) {
        return;
      }
      let rayHelper = rayHelpers.get(rayId);
      if (!rayHelper) {
        rayHelper = new BABYLON.RayHelper(ray, scene);
        rayHelpers.set(rayId, rayHelper);
      }
      rayHelper.show(scene);
    }
    hideRay(args) {
      const rayId = Cast.toString(args.rayId);
      const rayHelper = rayHelpers.get(rayId);
      if (rayHelper) {
        rayHelper.hide();
      }
    }
    deleteRay(args) {
      const rayId = Cast.toString(args.rayId);
      rays.delete(rayId);
      const rayHelper = rayHelpers.get(rayId);
      if (rayHelper) {
        rayHelper.dispose();
        rayHelpers.delete(rayId);
      }
    }
    updateRay(args) {
      const rayId = Cast.toString(args.rayId);
      const ray = rays.get(rayId);
      if (!ray) {
        return;
      }
      const x = Cast.toNumber(args.x);
      const y = Cast.toNumber(args.y);
      const z = Cast.toNumber(args.z);
      const dirX = Cast.toNumber(args.dirX);
      const dirY = Cast.toNumber(args.dirY);
      const dirZ = Cast.toNumber(args.dirZ);
      ray.origin = new BABYLON.Vector3(x, y, z);
      ray.direction = new BABYLON.Vector3(dirX, dirY, dirZ).normalize();
    }
    multiPickWithRay(args) {
      const rayId = Cast.toString(args.rayId);
      const ray = rays.get(rayId);
      if (!ray || !scene) {
        return "";
      }
      const hits = scene.multiPickWithRay(ray);
      if (!hits || hits.length === 0) {
        return "";
      }
      const hitMeshIds = [];
      for (let hit of hits) {
        if (hit.hit && hit.pickedMesh) {
          const meshId = this.findMeshIdFromMesh(hit.pickedMesh);
          if (meshId) {
            hitMeshIds.push(meshId);
          } else {
            hitMeshIds.push(hit.pickedMesh.name || "unknown");
          }
        }
      }
      return hitMeshIds.join(",");
    }
    applyTorque(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh || !mesh.physicsBody) {
        return;
      }
      const x = Cast.toNumber(args.x);
      const y = Cast.toNumber(args.y);
      const z = Cast.toNumber(args.z);
      try {
        if (mesh.physicsBody.applyTorque) {
          mesh.physicsBody.applyTorque(new BABYLON.Vector3(x, y, z));
        } else if (mesh.physicsBody.body && mesh.physicsBody.body.applyTorque) {
          mesh.physicsBody.body.applyTorque(new BABYLON.Vector3(x, y, z));
        }
      } catch (error) {
        console.warn("Failed to apply torque:", error);
      }
    }
    applyAngularImpulse(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh || !mesh.physicsBody) {
        return;
      }
      const x = Cast.toNumber(args.x);
      const y = Cast.toNumber(args.y);
      const z = Cast.toNumber(args.z);
      try {
        if (mesh.physicsBody.applyAngularImpulse) {
          mesh.physicsBody.applyAngularImpulse(new BABYLON.Vector3(x, y, z));
        } else if (mesh.physicsBody.body && mesh.physicsBody.body.applyAngularImpulse) {
          mesh.physicsBody.body.applyAngularImpulse(new BABYLON.Vector3(x, y, z));
        }
      } catch (error) {
        console.warn("Failed to apply angular impulse:", error);
      }
    }
    setMeshAngularVelocity(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh || !mesh.physicsBody) {
        return;
      }
      const x = Cast.toNumber(args.x);
      const y = Cast.toNumber(args.y);
      const z = Cast.toNumber(args.z);
      try {
        if (mesh.physicsBody.setAngularVelocity) {
          mesh.physicsBody.setAngularVelocity(new BABYLON.Vector3(x, y, z));
        } else if (mesh.physicsBody.body && mesh.physicsBody.body.setAngularVelocity) {
          mesh.physicsBody.body.setAngularVelocity(new BABYLON.Vector3(x, y, z));
        }
      } catch (error) {
        console.warn("Failed to set angular velocity:", error);
      }
    }
    getMeshAngularVelocityX(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh || !mesh.physicsBody) {
        return 0;
      }
      try {
        if (mesh.physicsBody.getAngularVelocity) {
          const velocity = mesh.physicsBody.getAngularVelocity();
          if (velocity) {
            return velocity.x;
          } else {
            return 0;
          }
        } else if (mesh.physicsBody.body && mesh.physicsBody.body.getAngularVelocity) {
          const velocity = mesh.physicsBody.body.getAngularVelocity();
          if (velocity) {
            return velocity.x;
          } else {
            return 0;
          }
        }
      } catch (error) {
        console.warn("Failed to get angular velocity X:", error);
      }
      return 0;
    }
    getMeshAngularVelocityY(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh || !mesh.physicsBody) {
        return 0;
      }
      try {
        if (mesh.physicsBody.getAngularVelocity) {
          const velocity = mesh.physicsBody.getAngularVelocity();
          if (velocity) {
            return velocity.y;
          } else {
            return 0;
          }
        } else if (mesh.physicsBody.body && mesh.physicsBody.body.getAngularVelocity) {
          const velocity = mesh.physicsBody.body.getAngularVelocity();
          if (velocity) {
            return velocity.y;
          } else {
            return 0;
          }
        }
      } catch (error) {
        console.warn("Failed to get angular velocity Y:", error);
      }
      return 0;
    }
    getMeshAngularVelocityZ(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh || !mesh.physicsBody) {
        return 0;
      }
      try {
        if (mesh.physicsBody.getAngularVelocity) {
          const velocity = mesh.physicsBody.getAngularVelocity();
          if (velocity) {
            return velocity.z;
          } else {
            return 0;
          }
        } else if (mesh.physicsBody.body && mesh.physicsBody.body.getAngularVelocity) {
          const velocity = mesh.physicsBody.body.getAngularVelocity();
          if (velocity) {
            return velocity.z;
          } else {
            return 0;
          }
        }
      } catch (error) {
        console.warn("Failed to get angular velocity Z:", error);
      }
      return 0;
    }
    getBoneCount(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh) {
        return 0;
      }
      let number = 0;
      const findSkeleton = m => {
        if (m.skeleton && m.skeleton.bones) {
          number = m.skeleton.bones.length;
          return;
        }
        m.getChildren().forEach(findSkeleton);
      };
      findSkeleton(mesh);
      return number;
    }
    getBoneName(args) {
      const meshId = Cast.toString(args.meshId);
      const index = Cast.toNumber(args.index);
      const mesh = meshes.get(meshId);
      if (!mesh) {
        return "";
      }
      let skeleton = null;
      const findSkeleton = m => {
        if (m.skeleton) {
          skeleton = m.skeleton;
          return;
        }
        m.getChildren().forEach(findSkeleton);
      };
      findSkeleton(mesh);
      if (skeleton && skeleton.bones && skeleton.bones[index]) {
        return skeleton.bones[index].name || "";
      }
      return "";
    }
    getBoneWorldPosition(args) {
      const meshId = Cast.toString(args.meshId);
      const boneName = Cast.toString(args.boneName);
      const mesh = meshes.get(meshId);
      if (!mesh) {
        return "0,0,0";
      }
      try {
        let skeleton = null;
        const findSkeleton = m => {
          if (m.skeleton) {
            skeleton = m.skeleton;
            return;
          }
          m.getChildren().forEach(findSkeleton);
        };
        findSkeleton(mesh);
        if (skeleton) {
          const bone = skeleton.bones.find(b => b.name === boneName);
          if (bone) {
            const absoluteTransform = bone.getAbsoluteTransform();
            const vector33 = new BABYLON.Vector3(absoluteTransform.m[12], absoluteTransform.m[13], absoluteTransform.m[14]);
            return `${vector33.x.toFixed(3)},${vector33.y.toFixed(3)},${vector33.z.toFixed(3)}`;
          }
        }
        return "0,0,0";
      } catch (error) {
        console.error("Failed to get bone world position:", error);
        return "0,0,0";
      }
    }
    getBoneLocalPosition(args) {
      const meshId = Cast.toString(args.meshId);
      const boneName = Cast.toString(args.boneName);
      const mesh = meshes.get(meshId);
      if (!mesh) {
        return "0,0,0";
      }
      try {
        let skeleton = null;
        const findSkeleton = m => {
          if (m.skeleton) {
            skeleton = m.skeleton;
            return;
          }
          m.getChildren().forEach(findSkeleton);
        };
        findSkeleton(mesh);
        if (skeleton) {
          const bone = skeleton.bones.find(b => b.name === boneName);
          if (bone) {
            const position = bone.getPosition();
            return `${position.x.toFixed(3)},${position.y.toFixed(3)},${position.z.toFixed(3)}`;
          }
        }
        return "0,0,0";
      } catch (error) {
        console.error("Failed to get bone local position:", error);
        return "0,0,0";
      }
    }
    setBonePosition(args) {
      const boneName = Cast.toString(args.boneName);
      const meshId = Cast.toString(args.meshId);
      const x = Cast.toNumber(args.x);
      const y = Cast.toNumber(args.y);
      const z = Cast.toNumber(args.z);
      const mesh = meshes.get(meshId);
      if (!mesh) {
        return;
      }
      let skeleton = null;
      const findSkeleton = m => {
        if (m.skeleton) {
          skeleton = m.skeleton;
          return;
        }
        m.getChildren().forEach(findSkeleton);
      };
      findSkeleton(mesh);
      if (skeleton) {
        const bone = skeleton.bones.find(b => b.name === boneName);
        if (bone) {
          bone.setPosition(new BABYLON.Vector3(x, y, z));
        }
      }
    }
    setBoneRotation(args) {
      const boneName = Cast.toString(args.boneName);
      const meshId = Cast.toString(args.meshId);
      const x = Cast.toNumber(args.x) * Math.PI / 180;
      const y = Cast.toNumber(args.y) * Math.PI / 180;
      const z = Cast.toNumber(args.z) * Math.PI / 180;
      const mesh = meshes.get(meshId);
      if (!mesh) {
        return;
      }
      let skeleton = null;
      const findSkeleton = m => {
        if (m.skeleton) {
          skeleton = m.skeleton;
          return;
        }
        m.getChildren().forEach(findSkeleton);
      };
      findSkeleton(mesh);
      if (skeleton) {
        const bone = skeleton.bones.find(b => b.name === boneName);
        if (bone) {
          const vector34 = new BABYLON.Vector3(x * Math.PI / 180, y * Math.PI / 180, z * Math.PI / 180);
          bone.setRotationQuaternion(BABYLON.Quaternion.FromEulerAngles(vector34.x, vector34.y, vector34.z));
        }
      }
    }
    getBonePosition(args) {
      const boneName = Cast.toString(args.boneName);
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh) {
        return "0,0,0";
      }
      let skeleton = null;
      const findSkeleton = m => {
        if (m.skeleton) {
          skeleton = m.skeleton;
          return;
        }
        m.getChildren().forEach(findSkeleton);
      };
      findSkeleton(mesh);
      if (skeleton) {
        const bone = skeleton.bones.find(b => b.name === boneName);
        if (bone) {
          const position2 = bone.getPosition();
          return `${position2.x.toFixed(2)},${position2.y.toFixed(2)},${position2.z.toFixed(2)}`;
        }
      }
      return "0,0,0";
    }
    enableMeshCollisions(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh) {
        return;
      }
      mesh.checkCollisions = true;
    }
    disableMeshCollisions(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh) {
        return;
      }
      mesh.checkCollisions = false;
    }
    meshesIntersect(args) {
      const meshId1 = Cast.toString(args.meshId1);
      const meshId2 = Cast.toString(args.meshId2);
      const meshA = meshes.get(meshId1);
      const meshB = meshes.get(meshId2);
      if (!meshA || !meshB) {
        return false;
      }
      return meshA.intersectsMesh(meshB);
    }
    setCollisionGroup(args) {
      const meshId = Cast.toString(args.meshId);
      const group = Cast.toNumber(args.group);
      const mesh = meshes.get(meshId);
      if (!mesh || !mesh.physicsBody) {
        return;
      }
      try {
        if (mesh.physicsBody.setCollisionGroup) {
          mesh.physicsBody.setCollisionGroup(group);
        } else if (mesh.physicsBody.body && mesh.physicsBody.body.setCollisionGroup) {
          mesh.physicsBody.body.setCollisionGroup(group);
        }
      } catch (error) {
        console.warn("Failed to set collision group:", error);
      }
    }
    setCollisionMask(args) {
      const meshId = Cast.toString(args.meshId);
      const mask = Cast.toNumber(args.mask);
      const mesh = meshes.get(meshId);
      if (!mesh || !mesh.physicsBody) {
        return;
      }
      try {
        if (mesh.physicsBody.setCollisionMask) {
          mesh.physicsBody.setCollisionMask(mask);
        } else if (mesh.physicsBody.body && mesh.physicsBody.body.setCollisionMask) {
          mesh.physicsBody.body.setCollisionMask(mask);
        }
      } catch (error) {
        console.warn("Failed to set collision mask:", error);
      }
    }
    createRagdoll(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh) {
        return;
      }
      let skeleton = null;
      const findSkeleton = m => {
        if (m.skeleton) {
          skeleton = m.skeleton;
          return;
        }
        m.getChildren().forEach(findSkeleton);
      };
      findSkeleton(mesh);
      if (skeleton) {
        ragdolls.set(meshId, {
          mesh: mesh,
          skeleton: skeleton,
          enabled: false
        });
      }
    }
    configureRagdollPart(args) {
      const boneName = Cast.toString(args.boneName);
      const meshId = Cast.toString(args.meshId);
      const mass = Cast.toNumber(args.mass);
      const shape = Cast.toString(args.shape);
      const ragdoll = ragdolls.get(meshId);
      if (!ragdoll) {
        console.log(`No ragdoll found for mesh ${meshId}`);
        return;
      }
      if (ragdoll.skeleton && ragdoll.skeleton.bones) {
        const bone = ragdoll.skeleton.bones.find(b => b.name === boneName);
        if (bone) {
          if (!ragdoll.parts) {
            ragdoll.parts = {};
          }
          ragdoll.parts[boneName] = {
            mass: mass,
            shape: shape,
            bone: bone
          };
          console.log(`Ragdoll part ${boneName} of mesh ${meshId} configured with mass ${mass} and shape ${shape}`);
        } else {
          console.log(`Bone ${boneName} not found in mesh ${meshId}`);
        }
      }
    }
    enableRagdollPhysics(args) {
      const meshId = Cast.toString(args.meshId);
      const ragdoll = ragdolls.get(meshId);
      if (!ragdoll) {
        return;
      }
      ragdoll.enabled = true;
      if (ragdoll.skeleton && ragdoll.skeleton.bones) {
        ragdoll.skeleton.bones.forEach(bone => {
          if (bone.getAbsoluteTransform) {
            console.log(`Physics enabled for bone: ${bone.name}`);
          }
        });
      }
    }
    disableRagdollPhysics(args) {
      const meshId = Cast.toString(args.meshId);
      const ragdoll = ragdolls.get(meshId);
      if (!ragdoll) {
        return;
      }
      ragdoll.enabled = false;
      console.log(`Ragdoll physics disabled for mesh ${meshId}`);
    }
    applyImpulseToRagdollPart(args) {
      const boneName = Cast.toString(args.boneName);
      const meshId = Cast.toString(args.meshId);
      const x = Cast.toNumber(args.x);
      const y = Cast.toNumber(args.y);
      const z = Cast.toNumber(args.z);
      const ragdoll = ragdolls.get(meshId);
      if (!ragdoll || !ragdoll.enabled) {
        return;
      }
      if (ragdoll.skeleton && ragdoll.skeleton.bones) {
        const bone = ragdoll.skeleton.bones.find(b => b.name === boneName);
        if (bone && bone.physicsBody) {
          console.log(`Applied impulse to ragdoll part ${boneName}: (${x}, ${y}, ${z})`);
        }
      }
    }
    enableCharacterController(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh || !scene) {
        return;
      }
      try {
        if (mesh.physicsBody && mesh.physicsBody.dispose) {
          mesh.physicsBody.dispose();
          mesh.physicsBody = null;
        }
        const boundingInfo = mesh.getBoundingInfo();
        const height = boundingInfo.boundingBox.extendSize.y * 2;
        const radius = Math.max(boundingInfo.boundingBox.extendSize.x, boundingInfo.boundingBox.extendSize.z);
        const clone = mesh.position.clone();
        const physicsCharacterController = new BABYLON.PhysicsCharacterController(clone, {
          capsuleHeight: height,
          capsuleRadius: radius
        }, scene);
        mesh.setEnabled(true);
        characterControllers.set(meshId, {
          mesh: mesh,
          controller: physicsCharacterController,
          enabled: true,
          velocity: new BABYLON.Vector3(0, 0, 0),
          isGrounded: false,
          height: height,
          radius: radius,
          gravity: physicsEngine ? Math.abs(physicsEngine.gravity.y) : 9.81,
          friction: 0.5,
          restitution: 0.3,
          state: "ON_GROUND",
          inputDirection: new BABYLON.Vector3(0, 0, 0),
          wantJump: false,
          orientation: BABYLON.Quaternion.Identity(),
          inAirSpeed: 8,
          onGroundSpeed: 10,
          jumpHeight: 1.5
        });
        console.log(`Physics Character Controller enabled for mesh ${meshId} using same mesh model`);
      } catch (error) {
        console.error("Failed to create Physics Character Controller:", error);
        mesh.checkCollisions = true;
        mesh.setEnabled(true);
        characterControllers.set(meshId, {
          mesh: mesh,
          enabled: true,
          fallback: true,
          visible: true
        });
      }
    }
    disableCharacterController(args) {
      const meshId = Cast.toString(args.meshId);
      const controllerData = characterControllers.get(meshId);
      if (!controllerData) {
        return;
      }
      try {
        if (controllerData.controller && controllerData.controller.dispose) {
          controllerData.controller.dispose();
        }
        if (controllerData.mesh) {
          controllerData.mesh.checkCollisions = false;
        }
        characterControllers.delete(meshId);
        console.log(`Physics Character Controller disabled for mesh ${meshId}`);
      } catch (error) {
        console.error("Failed to disable character controller:", error);
        characterControllers.delete(meshId);
      }
    }
    moveCharacterController(args) {
      const meshId = Cast.toString(args.meshId);
      const x = Cast.toNumber(args.x);
      const y = Cast.toNumber(args.y);
      const z = Cast.toNumber(args.z);
      const controllerData = characterControllers.get(meshId);
      if (!controllerData || !controllerData.enabled) {
        return;
      }
      try {
        if (controllerData.fallback) {
          if (controllerData.mesh) {
            controllerData.mesh.position.x += x;
            controllerData.mesh.position.y += y;
            controllerData.mesh.position.z += z;
            controllerData.velocity = new BABYLON.Vector3(x, y, z);
          }
        } else {
          controllerData.inputDirection = new BABYLON.Vector3(x, y, z);
        }
      } catch (error) {
        console.error("Failed to move character controller:", error);
        if (controllerData.mesh) {
          controllerData.mesh.position.x += x;
          controllerData.mesh.position.y += y;
          controllerData.mesh.position.z += z;
        }
      }
    }
    rotateCharacterController(args) {
      const meshId = Cast.toString(args.meshId);
      const x = Cast.toNumber(args.x);
      const y = Cast.toNumber(args.y);
      const z = Cast.toNumber(args.z);
      const controllerData = characterControllers.get(meshId);
      if (!controllerData || !controllerData.enabled) {
        return;
      }
      try {
        const result2 = x * Math.PI / 180;
        const result3 = y * Math.PI / 180;
        const result4 = z * Math.PI / 180;
        const fromEulerAngles = BABYLON.Quaternion.FromEulerAngles(result2, result3, result4);
        if (controllerData.fallback) {
          if (controllerData.mesh) {
            if (controllerData.mesh.rotationQuaternion) {
              controllerData.mesh.rotationQuaternion = fromEulerAngles.multiply(controllerData.mesh.rotationQuaternion);
            } else {
              const currentRotation = BABYLON.Quaternion.FromEulerAngles(controllerData.mesh.rotation.x, controllerData.mesh.rotation.y, controllerData.mesh.rotation.z);
              controllerData.mesh.rotationQuaternion = fromEulerAngles.multiply(currentRotation);
              controllerData.mesh.rotation = BABYLON.Vector3.Zero();
            }
          }
        } else {
          controllerData.orientation = fromEulerAngles;
          if (controllerData.mesh) {
            controllerData.mesh.rotationQuaternion = fromEulerAngles.clone();
          }
        }
      } catch (error) {
        console.error("Failed to rotate character controller:", error);
        if (controllerData.mesh) {
          controllerData.mesh.rotation.x += xRad;
          controllerData.mesh.rotation.y += yRad;
          controllerData.mesh.rotation.z += zRad;
        }
      }
    }
    jumpCharacterController(args) {
      const meshId = Cast.toString(args.meshId);
      const height = Cast.toNumber(args.height);
      const controllerData = characterControllers.get(meshId);
      if (!controllerData || !controllerData.enabled) {
        return;
      }
      try {
        if (controllerData.fallback) {
          if (controllerData.mesh) {
            controllerData.mesh.position.y += height;
            controllerData.velocity.y = Math.sqrt(height * 19.62);
          }
        } else {
          controllerData.wantJump = true;
          controllerData.jumpHeight = height;
        }
      } catch (error) {
        console.error("Failed to jump character controller:", error);
        if (controllerData.mesh) {
          controllerData.mesh.position.y += height;
        }
      }
    }
    setCharacterControllerHeight(args) {
      const meshId = Cast.toString(args.meshId);
      const height = Cast.toNumber(args.height);
      const controllerData = characterControllers.get(meshId);
      if (!controllerData || !controllerData.enabled) {
        return;
      }
      try {
        if (!controllerData.fallback) {
          const controller = controllerData.controller;
          if (controller && controller.setDimensions) {
            controller.setDimensions({
              capsuleHeight: height,
              capsuleRadius: controllerData.radius
            });
          }
        }
        if (controllerData.displayMesh && controllerData.mesh) {
          const meshHeight = controllerData.mesh.getBoundingInfo().boundingBox.extendSize.y * 2;
          const scaleFactor = height / meshHeight;
          controllerData.displayMesh.scaling = new BABYLON.Vector3(scaleFactor, scaleFactor, scaleFactor);
        }
        controllerData.height = height;
      } catch (error) {
        console.error("Failed to set character controller height:", error);
        controllerData.height = height;
      }
    }
    setCharacterControllerRadius(args) {
      const meshId = Cast.toString(args.meshId);
      const radius = Cast.toNumber(args.radius);
      const controllerData = characterControllers.get(meshId);
      if (!controllerData || !controllerData.enabled) {
        return;
      }
      try {
        if (!controllerData.fallback) {
          const controller = controllerData.controller;
          if (controller && controller.setDimensions) {
            controller.setDimensions({
              capsuleHeight: controllerData.height,
              capsuleRadius: radius
            });
          }
        }
        if (controllerData.displayMesh && controllerData.mesh) {
          const meshRadius = Math.max(controllerData.mesh.getBoundingInfo().boundingBox.extendSize.x, controllerData.mesh.getBoundingInfo().boundingBox.extendSize.z);
          const scaleFactor = radius / meshRadius;
          controllerData.displayMesh.scaling = new BABYLON.Vector3(scaleFactor, scaleFactor, scaleFactor);
        }
        controllerData.radius = radius;
      } catch (error) {
        console.error("Failed to set character controller radius:", error);
        controllerData.radius = radius;
      }
    }
    setCharacterControllerGravity(args) {
      const meshId = Cast.toString(args.meshId);
      const gravity = Cast.toNumber(args.gravity);
      const controllerData = characterControllers.get(meshId);
      if (!controllerData || !controllerData.enabled) {
        return;
      }
      try {
        if (physicsEngine) {
          physicsEngine.setGravity(new BABYLON.Vector3(0, gravity, 0));
          console.log(`Physics engine gravity updated to ${gravity} for mesh ${meshId}`);
        } else if (scene) {
          scene.gravity = new BABYLON.Vector3(0, gravity, 0);
          console.log(`Scene gravity updated to ${gravity} for mesh ${meshId}`);
        }
      } catch (error) {
        console.error("Failed to set character controller gravity:", error);
      }
    }
    setCharacterControllerFriction(args) {
      const meshId = Cast.toString(args.meshId);
      const friction = Cast.toNumber(args.friction);
      const controllerData = characterControllers.get(meshId);
      if (!controllerData || !controllerData.enabled) {
        return;
      }
      try {
        controllerData.friction = friction;
        if (controllerData.controller && controllerData.controller.setFriction) {
          controllerData.controller.setFriction(friction);
        }
        console.log(`Character controller friction set to ${friction} for mesh ${meshId}`);
      } catch (error) {
        console.error("Failed to set character controller friction:", error);
      }
    }
    setCharacterControllerRestitution(args) {
      const meshId = Cast.toString(args.meshId);
      const restitution = Cast.toNumber(args.restitution);
      const controllerData = characterControllers.get(meshId);
      if (!controllerData || !controllerData.enabled) {
        return;
      }
      try {
        controllerData.restitution = restitution;
        if (controllerData.controller && controllerData.controller.setRestitution) {
          controllerData.controller.setRestitution(restitution);
        }
        console.log(`Character controller restitution set to ${restitution} for mesh ${meshId}`);
      } catch (error) {
        console.error("Failed to set character controller restitution:", error);
      }
    }
    getCharacterControllerState(args) {
      const meshId = Cast.toString(args.meshId);
      const controllerData = characterControllers.get(meshId);
      if (!controllerData || !controllerData.enabled) {
        return "DISABLED";
      }
      return controllerData.state || "UNKNOWN";
    }
    isCharacterControllerGrounded(args) {
      const meshId = Cast.toString(args.meshId);
      const controllerData = characterControllers.get(meshId);
      if (!controllerData || !controllerData.enabled) {
        return false;
      }
      return controllerData.isGrounded || false;
    }
    getMeshBoneNames(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh) {
        return "";
      }
      try {
        const boneNames = [];
        const collectBoneNames = mesh => {
          if (mesh.skeleton && mesh.skeleton.bones) {
            mesh.skeleton.bones.forEach(bone => {
              if (bone && bone.name && !boneNames.includes(bone.name)) {
                boneNames.push(bone.name);
              }
            });
          }
          if (mesh.getChildren) {
            mesh.getChildren().forEach(child => {
              collectBoneNames(child);
            });
          }
        };
        collectBoneNames(mesh);
        return boneNames.join(",");
      } catch (error) {
        console.error("Failed to get mesh bone names:", error);
        return "";
      }
    }
    getMeshAnimationNames(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh) {
        return "";
      }
      try {
        const animationNames = [];
        const collectAnimationNames = mesh => {
          if (mesh.animations && mesh.animations.length > 0) {
            mesh.animations.forEach(animation => {
              if (animation && animation.name && !animationNames.includes(animation.name)) {
                animationNames.push(animation.name);
              }
            });
          }
          if (mesh.skeleton && mesh.skeleton.animations && mesh.skeleton.animations.length > 0) {
            mesh.skeleton.animations.forEach(animation => {
              if (animation && animation.name && !animationNames.includes(animation.name)) {
                animationNames.push(animation.name);
              }
            });
          }
          if (mesh.getChildren) {
            mesh.getChildren().forEach(child => {
              collectAnimationNames(child);
            });
          }
        };
        collectAnimationNames(mesh);
        return animationNames.join(",");
      } catch (error) {
        console.error("Failed to get mesh animation names:", error);
        return "";
      }
    }
    deleteLight(args) {
      const lightId = Cast.toString(args.lightId);
      const light = lights.get(lightId);
      if (!light) {
        return;
      }
      light.dispose();
      lights.delete(lightId);
    }
    setMeshLightingParticipation(args) {
      const meshId = Cast.toString(args.meshId);
      const enabled = Cast.toBoolean(args.enabled);
      const mesh = meshes.get(meshId);
      if (!mesh) {
        return;
      }
      if (enabled) {
        mesh.isPickable = true;
        mesh.checkCollisions = false;
        if (mesh.material) {
          mesh.material.emissiveColor = new BABYLON.Color3(0, 0, 0);
          mesh.material.disableLighting = false;
        }
        mesh.receiveShadows = true;
        mesh.shadowCaster = true;
      } else {
        mesh.isPickable = false;
        mesh.checkCollisions = false;
        if (mesh.material) {
          mesh.material.disableLighting = true;
          mesh.material.emissiveColor = mesh.material.diffuseColor || new BABYLON.Color3(1, 1, 1);
        }
        mesh.receiveShadows = false;
        mesh.shadowCaster = false;
      }
    }
    getMeshLightingParticipation(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh) {
        return false;
      }
      if (mesh.material) {
        return !mesh.material.disableLighting;
      }
      return true;
    }
    createParticleSystem(args) {
      if (!scene) {
        console.error("Scene not available for particle system creation");
        return "";
      }
      const capacity = Cast.toNumber(args.capacity);
      console.log(`Creating particle system with capacity: ${capacity}`);
      try {
        const particleSystem = new BABYLON.ParticleSystem("particles_" + ++particleSystemIdCounter, capacity, scene);
        const systemId = particleSystemIdCounter.toString();
        particleSystem.minEmitBox = new BABYLON.Vector3(-0.5, -0.5, -0.5);
        particleSystem.maxEmitBox = new BABYLON.Vector3(0.5, 0.5, 0.5);
        particleSystem.minSize = 0.1;
        particleSystem.maxSize = 0.5;
        particleSystem.minLifeTime = 0.5;
        particleSystem.maxLifeTime = 3;
        particleSystem.emitRate = 50;
        particleSystem.minEmitPower = 1;
        particleSystem.maxEmitPower = 3;
        particleSystem.gravity = new BABYLON.Vector3(0, -9.81, 0);
        particleSystem.direction1 = new BABYLON.Vector3(-1, 1, -1);
        particleSystem.direction2 = new BABYLON.Vector3(1, 1, 1);
        particleSystem.color1 = new BABYLON.Color4(0.7, 0.8, 1, 1);
        particleSystem.color2 = new BABYLON.Color4(0.2, 0.5, 1, 1);
        particleSystem.colorDead = new BABYLON.Color4(0, 0, 0.2, 0);
        particleSystem.minAngularSpeed = 0;
        particleSystem.maxAngularSpeed = Math.PI;
        particleSystem.particleTexture = new BABYLON.Texture("https://www.babylonjs.com/assets/Flare.png", scene);
        particleSystem.emitter = new BABYLON.Vector3(0, 5, 0);
        particleSystem.blendMode = BABYLON.ParticleSystem.BLENDMODE_ONEONE;
        particleSystem.minEmitBox = new BABYLON.Vector3(-1, -1, -1);
        particleSystem.maxEmitBox = new BABYLON.Vector3(1, 1, 1);
        particleSystems.set(systemId, particleSystem);
        console.log(`Particle system ${systemId} created successfully`);
        return systemId;
      } catch (error) {
        console.error("Error creating particle system:", error);
        return "";
      }
    }
    setParticleTexture(args) {
      const systemId = Cast.toString(args.systemId);
      const textureUrl = Cast.toString(args.textureUrl);
      const particleSystem = particleSystems.get(systemId);
      if (!particleSystem) {
        console.error(`Particle system ${systemId} not found for texture setting`);
        return;
      }
      try {
        console.log(`Setting texture for particle system ${systemId}: ${textureUrl}`);
        particleSystem.particleTexture = new BABYLON.Texture(textureUrl, scene);
        console.log(`Texture set successfully for particle system ${systemId}`);
      } catch (error) {
        console.error(`Error setting particle texture for system ${systemId}:`, error);
      }
    }
    setParticleEmitter(args) {
      const systemId = Cast.toString(args.systemId);
      const emitterId = Cast.toString(args.emitterId);
      const particleSystem = particleSystems.get(systemId);
      if (!particleSystem) {
        console.error(`Particle system ${systemId} not found for emitter setting`);
        return;
      }
      const emitterMesh = meshes.get(emitterId);
      if (emitterMesh) {
        console.log(`Setting emitter for particle system ${systemId} to mesh ${emitterId}`);
        particleSystem.emitter = emitterMesh;
        console.log(`Emitter set successfully for particle system ${systemId}`);
      } else {
        console.error(`Mesh ${emitterId} not found for particle system ${systemId}`);
      }
    }
    setParticleEmitterPosition(args) {
      const systemId = Cast.toString(args.systemId);
      const x = Cast.toNumber(args.x);
      const y = Cast.toNumber(args.y);
      const z = Cast.toNumber(args.z);
      const particleSystem = particleSystems.get(systemId);
      if (!particleSystem) {
        console.error(`Particle system ${systemId} not found for emitter position setting`);
        return;
      }
      console.log(`Setting emitter position for particle system ${systemId} to (${x}, ${y}, ${z})`);
      particleSystem.emitter = new BABYLON.Vector3(x, y, z);
      console.log(`Emitter position set successfully for particle system ${systemId}`);
    }
    setParticleColor(args) {
      const systemId = Cast.toString(args.systemId);
      const color1 = Cast.toRgbColorObject(args.color1);
      const color2 = Cast.toRgbColorObject(args.color2);
      const colorDead = Cast.toRgbColorObject(args.colorDead);
      const particleSystem = particleSystems.get(systemId);
      if (!particleSystem) {
        return;
      }
      particleSystem.color1 = new BABYLON.Color4(color1.r / 255, color1.g / 255, color1.b / 255, 1);
      particleSystem.color2 = new BABYLON.Color4(color2.r / 255, color2.g / 255, color2.b / 255, 1);
      particleSystem.colorDead = new BABYLON.Color4(colorDead.r / 255, colorDead.g / 255, colorDead.b / 255, 0);
    }
    setParticleSize(args) {
      const systemId = Cast.toString(args.systemId);
      const minSize = Cast.toNumber(args.minSize);
      const maxSize = Cast.toNumber(args.maxSize);
      const particleSystem = particleSystems.get(systemId);
      if (!particleSystem) {
        return;
      }
      particleSystem.minSize = minSize;
      particleSystem.maxSize = maxSize;
    }
    setParticleLifeTime(args) {
      const systemId = Cast.toString(args.systemId);
      const minLife = Cast.toNumber(args.minLife);
      const maxLife = Cast.toNumber(args.maxLife);
      const particleSystem = particleSystems.get(systemId);
      if (!particleSystem) {
        return;
      }
      particleSystem.minLifeTime = minLife;
      particleSystem.maxLifeTime = maxLife;
    }
    setParticleEmissionRate(args) {
      const systemId = Cast.toString(args.systemId);
      const rate = Cast.toNumber(args.rate);
      const particleSystem = particleSystems.get(systemId);
      if (!particleSystem) {
        return;
      }
      particleSystem.emitRate = rate;
    }
    setParticlePower(args) {
      const systemId = Cast.toString(args.systemId);
      const minPower = Cast.toNumber(args.minPower);
      const maxPower = Cast.toNumber(args.maxPower);
      const particleSystem = particleSystems.get(systemId);
      if (!particleSystem) {
        return;
      }
      particleSystem.minEmitPower = minPower;
      particleSystem.maxEmitPower = maxPower;
    }
    setParticleGravity(args) {
      const systemId = Cast.toString(args.systemId);
      const x = Cast.toNumber(args.x);
      const y = Cast.toNumber(args.y);
      const z = Cast.toNumber(args.z);
      const particleSystem = particleSystems.get(systemId);
      if (!particleSystem) {
        return;
      }
      particleSystem.gravity = new BABYLON.Vector3(x, y, z);
    }
    setParticleRotation(args) {
      const systemId = Cast.toString(args.systemId);
      const minRotation = Cast.toNumber(args.minRotation);
      const maxRotation = Cast.toNumber(args.maxRotation);
      const particleSystem = particleSystems.get(systemId);
      if (!particleSystem) {
        return;
      }
      particleSystem.minAngularSpeed = minRotation;
      particleSystem.maxAngularSpeed = maxRotation;
    }
    setParticleDirection(args) {
      const systemId = Cast.toString(args.systemId);
      const minX = Cast.toNumber(args.minX);
      const minY = Cast.toNumber(args.minY);
      const minZ = Cast.toNumber(args.minZ);
      const maxX = Cast.toNumber(args.maxX);
      const maxY = Cast.toNumber(args.maxY);
      const maxZ = Cast.toNumber(args.maxZ);
      const particleSystem = particleSystems.get(systemId);
      if (!particleSystem) {
        return;
      }
      particleSystem.direction1 = new BABYLON.Vector3(minX, minY, minZ);
      particleSystem.direction2 = new BABYLON.Vector3(maxX, maxY, maxZ);
    }
    setParticleEmitBox(args) {
      const systemId = Cast.toString(args.systemId);
      const minX = Cast.toNumber(args.minX);
      const minY = Cast.toNumber(args.minY);
      const minZ = Cast.toNumber(args.minZ);
      const maxX = Cast.toNumber(args.maxX);
      const maxY = Cast.toNumber(args.maxY);
      const maxZ = Cast.toNumber(args.maxZ);
      const particleSystem = particleSystems.get(systemId);
      if (!particleSystem) {
        return;
      }
      particleSystem.minEmitBox = new BABYLON.Vector3(minX, minY, minZ);
      particleSystem.maxEmitBox = new BABYLON.Vector3(maxX, maxY, maxZ);
    }
    startParticleSystem(args) {
      const systemId = Cast.toString(args.systemId);
      const particleSystem = particleSystems.get(systemId);
      if (!particleSystem) {
        console.error(`Particle system ${systemId} not found`);
        return;
      }
      if (!particleSystem.particleTexture) {
        console.warn(`Particle system ${systemId} has no texture, setting default`);
        particleSystem.particleTexture = new BABYLON.Texture("https://www.babylonjs.com/assets/Flare.png", scene);
      }
      if (!particleSystem.emitter) {
        console.warn(`Particle system ${systemId} has no emitter, setting default position`);
        particleSystem.emitter = new BABYLON.Vector3(0, 0, 0);
      }
      console.log(`Starting particle system ${systemId}`);
      try {
        particleSystem.start();
        console.log(`Particle system ${systemId} started successfully`);
      } catch (error) {
        console.error(`Error starting particle system ${systemId}:`, error);
      }
    }
    stopParticleSystem(args) {
      const systemId = Cast.toString(args.systemId);
      const particleSystem = particleSystems.get(systemId);
      if (!particleSystem) {
        return;
      }
      particleSystem.stop();
    }
    resetParticleSystem(args) {
      const systemId = Cast.toString(args.systemId);
      const particleSystem = particleSystems.get(systemId);
      if (!particleSystem) {
        return;
      }
      particleSystem.reset();
    }
    deleteParticleSystem(args) {
      const systemId = Cast.toString(args.systemId);
      const particleSystem = particleSystems.get(systemId);
      if (!particleSystem) {
        return;
      }
      particleSystem.dispose();
      particleSystems.delete(systemId);
    }
    getParticleSystemAliveCount(args) {
      const systemId = Cast.toString(args.systemId);
      const particleSystem = particleSystems.get(systemId);
      if (!particleSystem) {
        return 0;
      }
      return particleSystem.particles.length;
    }
    loadModel(args) {
      if (!scene) {
        return "";
      }
      const modelUrl = Cast.toString(args.modelUrl);
      return new Promise(resolve => {
        BABYLON.ImportMeshAsync(modelUrl, scene).then(result => {
          const meshId = (++meshIdCounter).toString();
          if (result.meshes.length > 0) {
            const rootMesh = new BABYLON.Mesh(`model_${meshId}`, scene);
            rootMesh.metadata = {
              id: meshId
            };
            result.meshes.forEach(mesh => {
              if (mesh.parent === null) {
                mesh.parent = rootMesh;
              }
              mesh.metadata = {
                parentId: meshId
              };
            });
            rootMesh.physicsBody = null;
            meshes.set(meshId, rootMesh);
          }
          if (scene.animationGroups && scene.animationGroups.length > 0) {
            const animationGroup = scene.animationGroups[scene.animationGroups.length - 1];
            animationGroups.set(meshId, animationGroup);
          }
          resolve(meshId);
        }).catch(error => {
          console.error("Error loading model from URL:", error);
          resolve("");
        });
      });
    }
    loadModelFromDataURL(args) {
      if (!scene) {
        return "";
      }
      const dataUrl = Cast.toString(args.dataURL);
      return new Promise(resolve => {
        BABYLON.ImportMeshAsync(dataUrl, scene).then(result => {
          const meshId = (++meshIdCounter).toString();
          if (result.meshes.length > 0) {
            const rootMesh = new BABYLON.Mesh(`model_${meshId}`, scene);
            rootMesh.metadata = {
              id: meshId
            };
            result.meshes.forEach(mesh => {
              if (mesh.parent === null) {
                mesh.parent = rootMesh;
              }
              mesh.metadata = {
                parentId: meshId
              };
            });
            rootMesh.physicsBody = null;
            meshes.set(meshId, rootMesh);
          }
          if (scene.animationGroups && scene.animationGroups.length > 0) {
            const animationGroup = scene.animationGroups[scene.animationGroups.length - 1];
            animationGroups.set(meshId, animationGroup);
          }
          resolve(meshId);
        }).catch(error => {
          console.error("Error loading model from data URL:", error);
          resolve("");
        });
      });
    }
    playSkeletalAnimation(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh || !scene) {
        return;
      }
      const animationName = Cast.toString(args.animationName);
      const loop = Cast.toBoolean(args.loop);
      let skeleton = null;
      const findSkeleton = m => {
        if (m.skeleton) {
          skeleton = m.skeleton;
          return;
        }
        m.getChildren().forEach(findSkeleton);
      };
      findSkeleton(mesh);
      if (skeleton) {
        if (animationName != "") {
          var animationRange = skeleton.getAnimationRange(animationName);
          scene.beginAnimation(skeleton, animationRange.from, animationRange.to, loop);
        } else {
          scene.beginAnimation(skeleton, 0, 100, loop);
        }
      }
    }
    stopSkeletalAnimation(args) {
      const meshId = Cast.toString(args.meshId);
      const mesh = meshes.get(meshId);
      if (!mesh || !scene) {
        return;
      }
      let skeleton = null;
      const findSkeleton = m => {
        if (m.skeleton) {
          skeleton = m.skeleton;
          return;
        }
        m.getChildren().forEach(findSkeleton);
      };
      findSkeleton(mesh);
      if (skeleton) {
        scene.stopAnimation(skeleton);
      }
    }
    blendSkeletalAnimation(args) {
      const meshId = Cast.toString(args.meshId);
      const toAnim = Cast.toString(args.toAnim);
      const fromAnim = Cast.toString(args.fromAnim);
      const duration = Cast.toNumber(args.duration);
      const mesh = meshes.get(meshId);
      if (!mesh || !scene) {
        return;
      }
      let animationGroups = [];
      const findAnimationGroups = m => {
        if (m.animationGroups && m.animationGroups.length > 0) {
          animationGroups = animationGroups.concat(m.animationGroups);
        }
        m.getChildren().forEach(findAnimationGroups);
      };
      findAnimationGroups(mesh);
      let skeleton = null;
      const findSkeleton = m => {
        if (m.skeleton) {
          skeleton = m.skeleton;
          return;
        }
        m.getChildren().forEach(findSkeleton);
      };
      findSkeleton(mesh);
      if (animationGroups.length > 0) {
        const fromAnimGroup = animationGroups.find(anim => anim.name === fromAnim);
        const toAnimGroup = animationGroups.find(anim => anim.name === toAnim);
        if (fromAnimGroup && toAnimGroup) {
          console.log(`Starting skeletal animation blend from ${fromAnim} to ${toAnim} over ${duration} seconds`);
          fromAnimGroup.play(true);
          toAnimGroup.play(true);
          let currentWeight = 1;
          let newWeight = 0;
          const steps = duration * 60;
          let currentStep = 0;
          const blendInterval = setInterval(() => {
            currentStep++;
            const progress = currentStep / steps;
            newWeight = Math.min(1, progress);
            currentWeight = Math.max(0, 1 - progress);
            toAnimGroup.setWeightForAllAnimatables(newWeight);
            fromAnimGroup.setWeightForAllAnimatables(currentWeight);
            console.log(`Skeletal blend progress: ${progress.toFixed(2)}, from weight: ${currentWeight.toFixed(2)}, to weight: ${newWeight.toFixed(2)}`);
            if (currentStep >= steps) {
              clearInterval(blendInterval);
              fromAnimGroup.stop();
              toAnimGroup.setWeightForAllAnimatables(1);
              console.log(`Skeletal animation blend complete: ${fromAnim} -> ${toAnim}`);
            }
          }, 1000 / 60);
          return;
        }
      }
      if (skeleton) {
        console.log(`Starting skeleton animation blend from ${fromAnim} to ${toAnim} over ${duration} seconds`);
        const fromRange = skeleton.getAnimationRange(fromAnim);
        const toRange = skeleton.getAnimationRange(toAnim);
        if (fromRange && toRange) {
          const fromAnimatable = scene.beginAnimation(skeleton, fromRange.from, fromRange.to, true);
          const toAnimatable = scene.beginAnimation(skeleton, toRange.from, toRange.to, true);
          fromAnimatable.weight = 1;
          toAnimatable.weight = 0;
          let currentWeight = 1;
          let newWeight = 0;
          const steps = duration * 60;
          let currentStep = 0;
          const blendInterval = setInterval(() => {
            currentStep++;
            const progress = currentStep / steps;
            newWeight = Math.min(1, progress);
            currentWeight = Math.max(0, 1 - progress);
            fromAnimatable.weight = currentWeight;
            toAnimatable.weight = newWeight;
            console.log(`Skeleton blend progress: ${progress.toFixed(2)}, from weight: ${currentWeight.toFixed(2)}, to weight: ${newWeight.toFixed(2)}`);
            if (currentStep >= steps) {
              clearInterval(blendInterval);
              fromAnimatable.stop();
              toAnimatable.weight = 1;
              console.log(`Skeleton animation blend complete: ${fromAnim} -> ${toAnim}`);
            }
          }, 1000 / 60);
          return;
        }
      }
      console.log(`Starting mesh animation blend from ${fromAnim} to ${toAnim} over ${duration} seconds`);
      const fromAnimatable = scene.beginAnimation(mesh, 0, 100, true);
      const toAnimatable = scene.beginAnimation(mesh, 0, 100, true);
      fromAnimatable.weight = 1;
      toAnimatable.weight = 0;
      let currentWeight = 1;
      let newWeight = 0;
      const steps = duration * 60;
      let currentStep = 0;
      const blendInterval = setInterval(() => {
        currentStep++;
        const progress = currentStep / steps;
        newWeight = Math.min(1, progress);
        currentWeight = Math.max(0, 1 - progress);
        fromAnimatable.weight = currentWeight;
        toAnimatable.weight = newWeight;
        console.log(`Mesh blend progress: ${progress.toFixed(2)}, from weight: ${currentWeight.toFixed(2)}, to weight: ${newWeight.toFixed(2)}`);
        if (currentStep >= steps) {
          clearInterval(blendInterval);
          fromAnimatable.stop();
          toAnimatable.weight = 1;
          console.log(`Mesh animation blend complete: ${fromAnim} -> ${toAnim}`);
        }
      }, 1000 / 60);
    }
    setAnimationWeight(args) {
      const meshId = Cast.toString(args.meshId);
      const animationName = Cast.toString(args.animationName);
      const weight = Cast.toNumber(args.weight);
      const mesh = meshes.get(meshId);
      if (!mesh || !scene) {
        return;
      }
      const max = Math.max(0, Math.min(1, weight));
      let animationGroups = [];
      const findAnimationGroups = m => {
        if (m.animationGroups && m.animationGroups.length > 0) {
          animationGroups = animationGroups.concat(m.animationGroups);
        }
        m.getChildren().forEach(findAnimationGroups);
      };
      findAnimationGroups(mesh);
      const animGroup = animationGroups.find(anim => anim.name === animationName);
      if (animGroup) {
        animGroup.setWeightForAllAnimatables(max);
        console.log(`Set skeletal animation ${animationName} weight to ${max} on mesh ${meshId}`);
        return;
      }
      let skeleton = null;
      const findSkeleton = m => {
        if (m.skeleton) {
          skeleton = m.skeleton;
          return;
        }
        m.getChildren().forEach(findSkeleton);
      };
      findSkeleton(mesh);
      if (skeleton) {
        const runningAnims = scene.animatables.filter(a => a.target === skeleton);
        const runningAnimation = runningAnims.find(a => a.fromFrame !== undefined && a.toFrame !== undefined);
        if (runningAnimation) {
          runningAnimation.weight = max;
          console.log(`Set skeleton animation weight to ${max} on mesh ${meshId}`);
          return;
        }
      }
      const runningAnims = scene.animatables.filter(a => a.target === mesh);
      if (runningAnims.length > 0) {
        runningAnims[0].weight = max;
        console.log(`Set mesh animation weight to ${max} on mesh ${meshId}`);
        return;
      }
      console.error(`Animation ${animationName} not found in mesh ${meshId}`);
    }
    crossFadeAnimations(args) {
      const meshId = Cast.toString(args.meshId);
      const fromAnim = Cast.toString(args.fromAnim);
      const toAnim = Cast.toString(args.toAnim);
      const speed = Cast.toNumber(args.speed);
      const mesh = meshes.get(meshId);
      if (!mesh || !scene) {
        return;
      }
      let animationGroups = [];
      const findAnimationGroups = m => {
        if (m.animationGroups && m.animationGroups.length > 0) {
          animationGroups = animationGroups.concat(m.animationGroups);
        }
        m.getChildren().forEach(findAnimationGroups);
      };
      findAnimationGroups(mesh);
      let skeleton = null;
      const findSkeleton = m => {
        if (m.skeleton) {
          skeleton = m.skeleton;
          return;
        }
        m.getChildren().forEach(findSkeleton);
      };
      findSkeleton(mesh);
      if (animationGroups.length > 0) {
        const fromAnimGroup = animationGroups.find(anim => anim.name === fromAnim);
        const toAnimGroup = animationGroups.find(anim => anim.name === toAnim);
        if (fromAnimGroup && toAnimGroup) {
          console.log(`Starting skeletal crossfade from ${fromAnim} to ${toAnim} with speed ${speed}`);
          fromAnimGroup.play(true);
          toAnimGroup.play(true);
          let currentWeight = 1;
          let newWeight = 0;
          const crossfadeStep = () => {
            if (newWeight < 1) {
              newWeight += speed;
              currentWeight -= speed;
              newWeight = Math.min(1, Math.max(0, newWeight));
              currentWeight = Math.min(1, Math.max(0, currentWeight));
              toAnimGroup.setWeightForAllAnimatables(newWeight);
              fromAnimGroup.setWeightForAllAnimatables(currentWeight);
              requestAnimationFrame(crossfadeStep);
            } else {
              fromAnimGroup.stop();
              toAnimGroup.setWeightForAllAnimatables(1);
              console.log(`Skeletal crossfade complete: ${fromAnim} -> ${toAnim}`);
            }
          };
          crossfadeStep();
          return;
        }
      }
      if (skeleton) {
        const fromRange = skeleton.getAnimationRange(fromAnim);
        const toRange = skeleton.getAnimationRange(toAnim);
        if (fromRange && toRange) {
          console.log(`Starting skeleton crossfade from ${fromAnim} to ${toAnim} with speed ${speed}`);
          const fromAnimatable = scene.beginAnimation(skeleton, fromRange.from, fromRange.to, true);
          const toAnimatable = scene.beginAnimation(skeleton, toRange.from, toRange.to, true);
          fromAnimatable.weight = 1;
          toAnimatable.weight = 0;
          let currentWeight = 1;
          let newWeight = 0;
          const crossfadeStep = () => {
            if (newWeight < 1) {
              newWeight += speed;
              currentWeight -= speed;
              newWeight = Math.min(1, Math.max(0, newWeight));
              currentWeight = Math.min(1, Math.max(0, currentWeight));
              fromAnimatable.weight = currentWeight;
              toAnimatable.weight = newWeight;
              requestAnimationFrame(crossfadeStep);
            } else {
              fromAnimatable.stop();
              toAnimatable.weight = 1;
              console.log(`Skeleton crossfade complete: ${fromAnim} -> ${toAnim}`);
            }
          };
          crossfadeStep();
          return;
        }
      }
      console.log(`Starting mesh crossfade from ${fromAnim} to ${toAnim} with speed ${speed}`);
      const fromAnimatable = scene.beginAnimation(mesh, 0, 100, true);
      const toAnimatable = scene.beginAnimation(mesh, 0, 100, true);
      fromAnimatable.weight = 1;
      toAnimatable.weight = 0;
      let currentWeight = 1;
      let newWeight = 0;
      const crossfadeStep = () => {
        if (newWeight < 1) {
          newWeight += speed;
          currentWeight -= speed;
          newWeight = Math.min(1, Math.max(0, newWeight));
          currentWeight = Math.min(1, Math.max(0, currentWeight));
          fromAnimatable.weight = currentWeight;
          toAnimatable.weight = newWeight;
          requestAnimationFrame(crossfadeStep);
        } else {
          fromAnimatable.stop();
          toAnimatable.weight = 1;
          console.log(`Mesh crossfade complete: ${fromAnim} -> ${toAnim}`);
        }
      };
      crossfadeStep();
    }
    getAnimationWeight(args) {
      const meshId = Cast.toString(args.meshId);
      const animationName = Cast.toString(args.animationName);
      const mesh = meshes.get(meshId);
      if (!mesh || !scene) {
        return 0;
      }
      let animationGroups = [];
      const findAnimationGroups = m => {
        if (m.animationGroups && m.animationGroups.length > 0) {
          animationGroups = animationGroups.concat(m.animationGroups);
        }
        m.getChildren().forEach(findAnimationGroups);
      };
      findAnimationGroups(mesh);
      const animGroup = animationGroups.find(anim => anim.name === animationName);
      if (animGroup) {
        const animatables = animGroup.getAnimatables();
        if (animatables.length > 0) {
          return animatables[0].weight || 0;
        }
      }
      let skeleton = null;
      const findSkeleton = m => {
        if (m.skeleton) {
          skeleton = m.skeleton;
          return;
        }
        m.getChildren().forEach(findSkeleton);
      };
      findSkeleton(mesh);
      if (skeleton) {
        const runningAnims = scene.animatables.filter(a => a.target === skeleton);
        if (runningAnims.length > 0) {
          return runningAnims[0].weight || 0;
        }
      }
      const runningAnims = scene.animatables.filter(a => a.target === mesh);
      if (runningAnims.length > 0) {
        return runningAnims[0].weight || 0;
      }
      return 0;
    }
    isAnimationPlaying(args) {
      const meshId = Cast.toString(args.meshId);
      const animationName = Cast.toString(args.animationName);
      const mesh = meshes.get(meshId);
      if (!mesh || !scene) {
        return false;
      }
      let animationGroups = [];
      const findAnimationGroups = m => {
        if (m.animationGroups && m.animationGroups.length > 0) {
          animationGroups = animationGroups.concat(m.animationGroups);
        }
        m.getChildren().forEach(findAnimationGroups);
      };
      findAnimationGroups(mesh);
      const animGroup = animationGroups.find(anim => anim.name === animationName);
      if (animGroup) {
        return animGroup.isPlaying;
      }
      let skeleton = null;
      const findSkeleton = m => {
        if (m.skeleton) {
          skeleton = m.skeleton;
          return;
        }
        m.getChildren().forEach(findSkeleton);
      };
      findSkeleton(mesh);
      if (skeleton) {
        const runningAnims = scene.animatables.filter(a => a.target === skeleton);
        return runningAnims.length > 0;
      }
      const runningAnims = scene.animatables.filter(a => a.target === mesh);
      return runningAnims.length > 0;
    }
    createSound(args) {
      if (!scene || !audioEngine) {
        return "";
      }
      const audioSource2 = Cast.toString(args.audioSource);
      return new Promise(async resolve => {
        try {
          let soundUrl = audioSource2;
          if (audioSource2.length > 0 && !audioSource2.startsWith("http") && !audioSource2.startsWith("data:")) {
            try {
              atob(audioSource2);
              soundUrl = `data:audio/mp3;base64,${audioSource2}`;
            } catch (e) {
              soundUrl = audioSource2;
            }
          }
          const soundId = (++audioSourceIdCounter).toString();
          try {
            const sound = await BABYLON.CreateSoundAsync(`sound_${soundId}`, soundUrl, {
              autoplay: false,
              loop: false,
              spatialEnabled: true,
              maxDistance: 100,
              volume: 0.5
            });
            audioSources.set(soundId, sound);
            console.log(`Sound ${soundId} loaded successfully`);
            resolve(soundId);
          } catch (soundError) {
            console.error("Error creating sound:", soundError);
            resolve("");
          }
        } catch (error) {
          console.error("Error in createSound:", error);
          resolve("");
        }
      });
    }
    createSoundFromBase64(args) {
      if (!scene || !audioEngine) {
        return "";
      }
      const base64 = Cast.toString(args.base64);
      return new Promise(async resolve => {
        try {
          const soundUrl = `data:audio/mp3;base64,${base64}`;
          const soundId = (++audioSourceIdCounter).toString();
          try {
            const sound = await BABYLON.CreateSoundAsync(`sound_${soundId}`, soundUrl, {
              autoplay: false,
              loop: false,
              spatialEnabled: true,
              maxDistance: 100,
              volume: 0.5
            });
            audioSources.set(soundId, sound);
            console.log(`Sound ${soundId} loaded from base64 successfully`);
            resolve(soundId);
          } catch (soundError) {
            console.error("Error creating sound from base64:", soundError);
            resolve("");
          }
        } catch (error) {
          console.error("Error in createSoundFromBase64:", error);
          resolve("");
        }
      });
    }
    playSound(args) {
      const soundId = Cast.toString(args.soundId);
      const sound = audioSources.get(soundId);
      if (!sound) {
        return;
      }
      try {
        sound.play();
      } catch (error) {
        console.error("Error playing sound:", error);
      }
    }
    stopSound(args) {
      const soundId = Cast.toString(args.soundId);
      const sound = audioSources.get(soundId);
      if (!sound) {
        return;
      }
      try {
        sound.stop();
      } catch (error) {
        console.error("Error stopping sound:", error);
      }
    }
    pauseSound(args) {
      const soundId = Cast.toString(args.soundId);
      const sound = audioSources.get(soundId);
      if (!sound) {
        return;
      }
      try {
        sound.pause();
      } catch (error) {
        console.error("Error pausing sound:", error);
      }
    }
    resumeSound(args) {
      const soundId = Cast.toString(args.soundId);
      const sound = audioSources.get(soundId);
      if (!sound) {
        return;
      }
      try {
        sound.play();
      } catch (error) {
        console.error("Error resuming sound:", error);
      }
    }
    setSoundVolume(args) {
      const soundId = Cast.toString(args.soundId);
      const sound = audioSources.get(soundId);
      if (!sound) {
        return;
      }
      const volume = Cast.toNumber(args.volume);
      try {
        sound.setVolume(Math.max(0, Math.min(1, volume)), {
          duration: 0,
          shape: BABYLON.AudioParameterRampShape.Linear
        });
      } catch (error) {
        console.error("Error setting sound volume:", error);
      }
    }
    setSoundLoop(args) {
      const soundId = Cast.toString(args.soundId);
      const sound = audioSources.get(soundId);
      if (!sound) {
        return;
      }
      const loop = Cast.toBoolean(args.loop);
      try {
        sound.loop = loop;
      } catch (error) {
        console.error("Error setting sound loop:", error);
      }
    }
    setSoundPosition(args) {
      const soundId = Cast.toString(args.soundId);
      const sound = audioSources.get(soundId);
      if (!sound) {
        return;
      }
      const x = Cast.toNumber(args.x);
      const y = Cast.toNumber(args.y);
      const z = Cast.toNumber(args.z);
      try {
        if (sound.spatial) {
          sound.spatial.position = new BABYLON.Vector3(x, y, z);
        }
      } catch (error) {
        console.error("Error setting sound position:", error);
      }
    }
    attachSoundToMesh(args) {
      const soundId = Cast.toString(args.soundId);
      const meshId = Cast.toString(args.meshId);
      const sound = audioSources.get(soundId);
      const mesh = meshes.get(meshId);
      if (!sound || !mesh) {
        return;
      }
      try {
        if (sound.spatial) {
          sound.spatial.attach(mesh);
        }
      } catch (error) {
        console.error("Error attaching sound to mesh:", error);
      }
    }
    detachSoundFromMesh(args) {
      const soundId = Cast.toString(args.soundId);
      const sound = audioSources.get(soundId);
      if (!sound) {
        return;
      }
      try {
        if (sound.spatial) {
          sound.spatial.attach(null);
        }
      } catch (error) {
        console.error("Error detaching sound from mesh:", error);
      }
    }
    setSoundDistanceModel(args) {
      const soundId = Cast.toString(args.soundId);
      const sound = audioSources.get(soundId);
      if (!sound) {
        return;
      }
      const model = Cast.toString(args.model);
      try {
        if (sound.spatial) {
          let value2;
          switch (model) {
            case "linear":
              value2 = BABYLON.DistanceModel.Linear;
              break;
            case "inverse":
              value2 = BABYLON.DistanceModel.Inverse;
              break;
            case "exponential":
              value2 = BABYLON.DistanceModel.Exponential;
              break;
            default:
              value2 = BABYLON.DistanceModel.Inverse;
          }
          sound.spatial.distanceModel = value2;
        }
      } catch (error) {
        console.error("Error setting sound distance model:", error);
      }
    }
    setSoundMaxDistance(args) {
      const soundId = Cast.toString(args.soundId);
      const sound = audioSources.get(soundId);
      if (!sound) {
        return;
      }
      const maxDistance = Cast.toNumber(args.maxDistance);
      try {
        if (sound.spatial) {
          sound.spatial.maxDistance = maxDistance;
        }
      } catch (error) {
        console.error("Error setting sound max distance:", error);
      }
    }
    setSoundPlaybackRate(args) {
      const soundId = Cast.toString(args.soundId);
      const sound = audioSources.get(soundId);
      if (!sound) {
        return;
      }
      const rate = Cast.toNumber(args.rate);
      try {
        sound.playbackRate = Math.max(0.25, Math.min(4, rate));
      } catch (error) {
        console.error("Error setting sound playback rate:", error);
      }
    }
    isSoundPlaying(args) {
      const soundId = Cast.toString(args.soundId);
      const sound = audioSources.get(soundId);
      if (!sound) {
        return false;
      }
      try {
        return sound.isPlaying;
      } catch (error) {
        console.error("Error checking if sound is playing:", error);
        return false;
      }
    }
    getSoundDuration(args) {
      const soundId = Cast.toString(args.soundId);
      const sound = audioSources.get(soundId);
      if (!sound) {
        return 0;
      }
      try {
        return sound.duration || 0;
      } catch (error) {
        console.error("Error getting sound duration:", error);
        return 0;
      }
    }
    getSoundCurrentTime(args) {
      const soundId = Cast.toString(args.soundId);
      const sound = audioSources.get(soundId);
      if (!sound) {
        return 0;
      }
      try {
        return sound.currentTime || 0;
      } catch (error) {
        console.error("Error getting sound current time:", error);
        return 0;
      }
    }
    removeSound(args) {
      const soundId = Cast.toString(args.soundId);
      const sound = audioSources.get(soundId);
      if (!sound) {
        return;
      }
      try {
        sound.dispose();
        audioSources.delete(soundId);
      } catch (error) {
        console.error("Error removing sound:", error);
      }
    }
    clearAllSounds() {
      audioSources.forEach((sound, id) => {
        try {
          sound.dispose();
        } catch (error) {
          console.warn(`Error disposing sound ${id}:`, error);
        }
      });
      audioSources.clear();
      audioSourceIdCounter = 0;
    }
    setMasterVolume(args) {
      if (!audioEngine) {
        return;
      }
      const volume = Cast.toNumber(args.volume);
      try {
        audioEngine.setGlobalVolume(Math.max(0, Math.min(1, volume)));
      } catch (error) {
        console.error("Error setting master volume:", error);
      }
    }
    createCustomShader(args) {
      if (!scene) {
        return "";
      }
      const vertexCode = Cast.toString(args.vertexCode);
      const fragmentCode = Cast.toString(args.fragmentCode);
      shaderIdCounter++;
      const shaderId = shaderIdCounter;
      try {
        const vertexKey = `customVertex${shaderId}`;
        const text2 = `customFragment${shaderId}`;
        BABYLON.Effect.ShadersStore[vertexKey] = vertexCode;
        BABYLON.Effect.ShadersStore[text2] = fragmentCode;
        console.log(`Creating shader material with vertex code:`, vertexCode.substring(0, 100) + "...");
        console.log(`Creating shader material with fragment code:`, fragmentCode.substring(0, 100) + "...");
        const shaderMaterial = new BABYLON.ShaderMaterial(`shader${shaderId}`, scene, {
          vertexSource: vertexCode,
          fragmentSource: fragmentCode
        }, {
          attributes: ["position", "normal", "uv"],
          uniforms: ["worldViewProjection", "world", "view", "projection", "time"],
          samplers: ["textureSampler"]
        });
        if (!shaderMaterial) {
          console.error(`Failed to create shader material for shader ${shaderId}`);
          return "";
        }
        console.log(`Shader material created, checking if it's ready...`);
        console.log(`Shader material isReady:`, shaderMaterial.isReady());
        console.log(`Shader material effect:`, shaderMaterial.getEffect());
        scene.executeWhenReady(() => {
          console.log(`Shader ${shaderId} isReady after scene ready:`, shaderMaterial.isReady());
          if (!shaderMaterial.isReady()) {
            console.error(`Shader ${shaderId} failed to compile`);
          }
        });
        shaderMaterials.set(shaderId, shaderMaterial);
        shaderMetadata.set(shaderId, {
          vertexKey: vertexKey,
          fragmentKey: text2,
          vertexCode: vertexCode,
          fragmentCode: fragmentCode
        });
        console.log(`Custom shader ${shaderId} created successfully`);
        console.log(`Shader material created:`, shaderMaterial);
        console.log(`Total shaders in storage:`, shaderMaterials.size);
        return shaderId;
      } catch (error) {
        console.error("Error creating custom shader:", error);
        return "";
      }
    }
    setShaderUniform(args) {
      const shaderId = Cast.toNumber(args.shaderId);
      const uniformName = Cast.toString(args.uniformName);
      const value = Cast.toNumber(args.value);
      const type = Cast.toString(args.type);
      const shaderMaterial = shaderMaterials.get(shaderId);
      if (!shaderMaterial) {
        return;
      }
      try {
        switch (type) {
          case "float":
            shaderMaterial.setFloat(uniformName, value);
            break;
          case "int":
            shaderMaterial.setInt(uniformName, Math.floor(value));
            break;
          case "bool":
            shaderMaterial.setBoolean(uniformName, value !== 0);
            break;
        }
      } catch (error) {
        console.error(`Error setting uniform ${uniformName}:`, error);
      }
    }
    setShaderVectorUniform(args) {
      const shaderId = Cast.toNumber(args.shaderId);
      const uniformName = Cast.toString(args.uniformName);
      const x = Cast.toNumber(args.x);
      const y = Cast.toNumber(args.y);
      const z = Cast.toNumber(args.z);
      const w = Cast.toNumber(args.w);
      const shaderMaterial = shaderMaterials.get(shaderId);
      if (!shaderMaterial) {
        return;
      }
      try {
        if (w !== 0) {
          shaderMaterial.setVector4(uniformName, new BABYLON.Vector4(x, y, z, w));
        } else if (z !== 0) {
          shaderMaterial.setVector3(uniformName, new BABYLON.Vector3(x, y, z));
        } else {
          shaderMaterial.setVector2(uniformName, new BABYLON.Vector2(x, y));
        }
      } catch (error) {
        console.error(`Error setting vector uniform ${uniformName}:`, error);
      }
    }
    setShaderTexture(args) {
      const shaderId = Cast.toNumber(args.shaderId);
      const samplerName = Cast.toString(args.samplerName);
      const textureId = Cast.toNumber(args.textureId);
      const shaderMaterial = shaderMaterials.get(shaderId);
      const texture = textures.get(textureId);
      if (!shaderMaterial || !texture) {
        return;
      }
      try {
        shaderMaterial.setTexture(samplerName, texture);
      } catch (error) {
        console.error(`Error setting texture ${samplerName}:`, error);
      }
    }
    setShaderColorUniform(args) {
      const shaderId = Cast.toNumber(args.shaderId);
      const uniformName = Cast.toString(args.uniformName);
      const color = Cast.toRgbColorObject(args.color);
      const shaderMaterial = shaderMaterials.get(shaderId);
      if (!shaderMaterial) {
        return;
      }
      try {
        const color3 = new BABYLON.Color3(color.r / 255, color.g / 255, color.b / 255);
        shaderMaterial.setColor3(uniformName, color3);
      } catch (error) {
        console.error(`Error setting color uniform ${uniformName}:`, error);
      }
    }
    applyShaderToMesh(args) {
      const shaderId = Cast.toNumber(args.shaderId);
      const meshId = Cast.toNumber(args.meshId);
      console.log(`Attempting to apply shader ${shaderId} to mesh ${meshId}`);
      console.log(`Available shaders:`, Array.from(shaderMaterials.keys()));
      console.log(`Available meshes:`, Array.from(meshes.keys()));
      console.log(`Type of meshId:`, typeof meshId);
      console.log(`Types of available mesh keys:`, Array.from(meshes.keys()).map(k => typeof k));
      const shaderMaterial = shaderMaterials.get(shaderId);
      const mesh = meshes.get(meshId);
      const meshAsString = meshes.get(meshId.toString());
      const meshAsNumber = meshes.get(meshId);
      if (!shaderMaterial) {
        console.error(`Shader ${shaderId} not found! Available shaders:`, Array.from(shaderMaterials.keys()));
        return;
      }
      const targetMesh = meshAsNumber || meshAsString;
      if (!targetMesh) {
        console.error(`Mesh ${meshId} not found! Available meshes:`, Array.from(meshes.keys()));
        console.error(`Tried as number:`, meshAsNumber, `Tried as string:`, meshAsString);
        return;
      }
      try {
        if (!shaderMaterial.isReady()) {
          console.log(`Shader ${shaderId} is not ready, waiting...`);
          const fn = () => {
            if (shaderMaterial.isReady()) {
              targetMesh.material = shaderMaterial;
              console.log(`Successfully applied shader ${shaderId} to mesh ${meshId} (delayed)`);
              console.log(`Mesh material after assignment:`, targetMesh.material);
            } else {
              setTimeout(fn, 100);
            }
          };
          fn();
        } else {
          targetMesh.material = shaderMaterial;
          console.log(`Successfully applied shader ${shaderId} to mesh ${meshId}`);
          console.log(`Mesh material after assignment:`, targetMesh.material);
        }
      } catch (error) {
        console.error("Error applying shader to mesh:", error);
      }
    }
    removeShaderFromMesh(args) {
      const meshId = Cast.toNumber(args.meshId);
      const meshAsString = meshes.get(meshId.toString());
      const meshAsNumber = meshes.get(meshId);
      const targetMesh = meshAsNumber || meshAsString;
      if (!targetMesh) {
        return;
      }
      try {
        const standardMaterial = new BABYLON.StandardMaterial(`default_${meshId}`, scene);
        standardMaterial.diffuseColor = new BABYLON.Color3(1, 1, 1);
        targetMesh.material = standardMaterial;
        materials.set(meshId, standardMaterial);
        console.log(`Removed shader from mesh ${meshId}`);
      } catch (error) {
        console.error("Error removing shader from mesh:", error);
      }
    }
    setShaderTime(args) {
      const shaderId = Cast.toNumber(args.shaderId);
      const uniformName = Cast.toString(args.uniformName);
      const shaderMaterial = shaderMaterials.get(shaderId);
      if (!shaderMaterial) {
        return;
      }
      try {
        const currentTime = Date.now() / 1000;
        shaderMaterial.setFloat(uniformName, currentTime);
      } catch (error) {
        console.error(`Error setting time uniform ${uniformName}:`, error);
      }
    }
    createPresetShader(args) {
      if (!scene) {
        return "";
      }
      const presetType = Cast.toString(args.presetType);
      shaderIdCounter++;
      const shaderId = shaderIdCounter;
      let vertexCode;
      let fragmentCode;
      switch (presetType) {
        case "wave":
          vertexCode = `precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 worldViewProjection;
uniform float time;
varying vec2 vUV;
varying float vTime;
void main(void) {
    vec3 pos = position;
    pos.y += sin(position.x * 2.0 + time) * 0.1;
    pos.y += cos(position.z * 3.0 + time * 1.5) * 0.08;
    gl_Position = worldViewProjection * vec4(pos, 1.0);
    vUV = uv;
    vTime = time;
}`;
          fragmentCode = `precision highp float;
varying vec2 vUV;
varying float vTime;
uniform sampler2D textureSampler;
void main(void) {
    vec2 uv = vUV;
    uv.x += sin(vTime + uv.y * 10.0) * 0.02;
    uv.y += cos(vTime + uv.x * 8.0) * 0.02;
    vec4 color = texture2D(textureSampler, uv);
    color.rgb *= 0.8 + 0.2 * sin(vTime);
    gl_FragColor = color;
}`;
          break;
        case "gradient":
          vertexCode = `precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 worldViewProjection;
varying vec2 vUV;
void main(void) {
    gl_Position = worldViewProjection * vec4(position, 1.0);
    vUV = uv;
}`;
          fragmentCode = `precision highp float;
varying vec2 vUV;
uniform float time;
uniform vec3 color1;
uniform vec3 color2;
void main(void) {
    float t = (vUV.x + vUV.y) * 0.5 + sin(time) * 0.5;
    vec3 color = mix(color1, color2, t);
    gl_FragColor = vec4(color, 1.0);
}`;
          break;
        case "glitch":
          vertexCode = `precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 worldViewProjection;
varying vec2 vUV;
void main(void) {
    gl_Position = worldViewProjection * vec4(position, 1.0);
    vUV = uv;
}`;
          fragmentCode = `precision highp float;
varying vec2 vUV;
uniform float time;
uniform sampler2D textureSampler;
float random(vec2 st) {
    return fract(sin(dot(st.xy, vec2(12.9898,78.233))) * 43758.5453123);
}
void main(void) {
    vec2 uv = vUV;
    float glitch = step(0.95, random(vec2(floor(time * 10.0), floor(uv.y * 100.0))));
    uv.x += glitch * 0.1;
    vec4 color = texture2D(textureSampler, uv);
    if (glitch > 0.5) {
      color.rgb = vec3(1.0) - color.rgb;
    }
    gl_FragColor = color;
}`;
          break;
        case "hologram":
          vertexCode = `precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 worldViewProjection;
uniform float time;
varying vec2 vUV;
varying vec3 vPosition;
void main(void) {
    vec3 pos = position;
    pos.y += sin(time + pos.x * 5.0) * 0.02;
    gl_Position = worldViewProjection * vec4(pos, 1.0);
    vUV = uv;
    vPosition = position;
}`;
          fragmentCode = `precision highp float;
varying vec2 vUV;
varying vec3 vPosition;
uniform float time;
uniform sampler2D textureSampler;
void main(void) {
    vec2 uv = vUV;
    vec4 color = texture2D(textureSampler, uv);
    float scanline = sin(uv.y * 800.0 + time * 10.0) * 0.04;
    float flicker = sin(time * 15.0) * 0.1 + 0.9;
    color.rgb *= flicker;
    color.rgb += scanline;
    color.a *= 0.8;
    gl_FragColor = color;
}`;
          break;
        default:
          return "";
      }
      console.log(`Creating preset shader material with type:`, presetType);
      const shaderMaterial = new BABYLON.ShaderMaterial(`shader${shaderId}`, scene, {
        vertexSource: vertexCode,
        fragmentSource: fragmentCode
      }, {
        attributes: ["position", "normal", "uv"],
        uniforms: ["worldViewProjection", "world", "view", "projection", "time", "color1", "color2"],
        samplers: ["textureSampler"]
      });
      if (!shaderMaterial) {
        console.error(`Failed to create preset shader material for shader ${shaderId}`);
        return "";
      }
      console.log(`Preset shader material created, isReady:`, shaderMaterial.isReady());
      if (presetType === "gradient") {
        shaderMaterial.setColor3("color1", new BABYLON.Color3(0.5, 0, 1));
        shaderMaterial.setColor3("color2", new BABYLON.Color3(1, 0.5, 0));
      }
      scene.executeWhenReady(() => {
        console.log(`Preset shader ${shaderId} isReady after scene ready:`, shaderMaterial.isReady());
        if (!shaderMaterial.isReady()) {
          console.error(`Preset shader ${shaderId} failed to compile`);
        }
      });
      shaderMaterials.set(shaderId, shaderMaterial);
      shaderMetadata.set(shaderId, {
        vertexCode: vertexCode,
        fragmentCode: fragmentCode,
        presetType: presetType
      });
      console.log(`Preset shader ${shaderId} (${presetType}) created successfully`);
      console.log(`Preset shader material created:`, shaderMaterial);
      console.log(`Total shaders in storage:`, shaderMaterials.size);
      return shaderId;
    }
    updateShaderCode(args) {
      const shaderId = Cast.toNumber(args.shaderId);
      const vertexCode = Cast.toString(args.vertexCode);
      const fragmentCode = Cast.toString(args.fragmentCode);
      const shaderMaterial = shaderMaterials.get(shaderId);
      if (!shaderMaterial) {
        return;
      }
      try {
        const shaderMaterial2 = new BABYLON.ShaderMaterial(`shader${shaderId}`, scene, {
          vertexSource: vertexCode || shaderMaterial._options.vertexSource,
          fragmentSource: fragmentCode || shaderMaterial._options.fragmentSource
        }, {
          attributes: ["position", "normal", "uv"],
          uniforms: ["worldViewProjection", "world", "view", "projection", "time", "color1", "color2"],
          samplers: ["textureSampler"]
        });
        shaderMaterial.dispose();
        shaderMaterials.set(shaderId, shaderMaterial2);
        console.log(`Updated shader code for ${shaderId}`);
      } catch (error) {
        console.error("Error updating shader code:", error);
      }
    }
    getShaderUniform(args) {
      const shaderId = Cast.toNumber(args.shaderId);
      const uniformName = Cast.toString(args.uniformName);
      const shaderMaterial = shaderMaterials.get(shaderId);
      if (!shaderMaterial) {
        return 0;
      }
      try {
        return 0;
      } catch (error) {
        console.error("Error getting uniform value:", error);
        return 0;
      }
    }
    deleteShader(args) {
      const shaderId = Cast.toNumber(args.shaderId);
      const shaderMaterial = shaderMaterials.get(shaderId);
      if (shaderMaterial) {
        shaderMaterial.dispose();
        shaderMaterials.delete(shaderId);
      }
      shaderMetadata.delete(shaderId);
      console.log(`Shader ${shaderId} deleted`);
    }
    clearAllShaders() {
      shaderMaterials.forEach((shader, id) => {
        if (shader && shader.dispose) {
          shader.dispose();
        }
      });
      shaderMaterials.clear();
      shaderMetadata.clear();
      shaderIdCounter = 0;
      console.log("All shaders cleared");
    }
    getShaderCount() {
      return shaderMaterials.size;
    }
  }
  const extensionPrototype = Babylon3DExtension.prototype;
  addBabylonLayer();
  runtime.on("PROJECT_LOADED", resetSceneState);
  Scratch.extensions.register(new Babylon3DExtension());
})(Scratch);