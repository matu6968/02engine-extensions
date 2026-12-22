// Name: ShangCloud
// ID: shangcloud
// Description: ShangCloud SDK for Scratch
// By: Yearnstudio <https://yearn.studio>
// License: MIT
(() => {
  const notImplementedError = () => {
    const error2 = new Error("not implemented");
    error2.code = "ENOSYS";
    return error2;
  };
  if (!globalThis.fs) {
    let fsWriteBuffer = "";
    globalThis.fs = {
      constants: {
        O_WRONLY: -1,
        O_RDWR: -1,
        O_CREAT: -1,
        O_TRUNC: -1,
        O_APPEND: -1,
        O_EXCL: -1,
        O_DIRECTORY: -1
      },
      writeSync(fd, buffer) {
        fsWriteBuffer += textDecoder.decode(buffer);
        const lastIndexOf = fsWriteBuffer.lastIndexOf("\n");
        if (lastIndexOf != -1) {
          console.log(fsWriteBuffer.substring(0, lastIndexOf));
          fsWriteBuffer = fsWriteBuffer.substring(lastIndexOf + 1);
        }
        return buffer.length;
      },
      write(fd, buffer, offset, length, position, callback) {
        if (offset !== 0 || length !== buffer.length || position !== null) {
          callback(notImplementedError());
          return;
        }
        const bytesWritten = this.writeSync(fd, buffer);
        callback(null, bytesWritten);
      },
      chmod(path, mode, callback) {
        callback(notImplementedError());
      },
      chown(path, uid, gid, callback) {
        callback(notImplementedError());
      },
      close(fd, callback) {
        callback(notImplementedError());
      },
      fchmod(fd, mode, callback) {
        callback(notImplementedError());
      },
      fchown(fd, uid, gid, callback) {
        callback(notImplementedError());
      },
      fstat(fd, callback) {
        callback(notImplementedError());
      },
      fsync(fd, callback) {
        callback(null);
      },
      ftruncate(fd, len, callback) {
        callback(notImplementedError());
      },
      lchown(path, uid, gid, callback) {
        callback(notImplementedError());
      },
      link(existingPath, newPath, callback) {
        callback(notImplementedError());
      },
      lstat(path, callback) {
        callback(notImplementedError());
      },
      mkdir(path, mode, callback) {
        callback(notImplementedError());
      },
      open(path, flags, mode, callback) {
        callback(notImplementedError());
      },
      read(fd, buffer, offset, length, position, callback) {
        callback(notImplementedError());
      },
      readdir(path, callback) {
        callback(notImplementedError());
      },
      readlink(path, callback) {
        callback(notImplementedError());
      },
      rename(oldPath, newPath, callback) {
        callback(notImplementedError());
      },
      rmdir(path, callback) {
        callback(notImplementedError());
      },
      stat(path, callback) {
        callback(notImplementedError());
      },
      symlink(target, path, callback) {
        callback(notImplementedError());
      },
      truncate(path, len, callback) {
        callback(notImplementedError());
      },
      unlink(path, callback) {
        callback(notImplementedError());
      },
      utimes(path, atime, mtime, callback) {
        callback(notImplementedError());
      }
    };
  }
  if (!globalThis.process) {
    globalThis.process = {
      getuid() {
        return -1;
      },
      getgid() {
        return -1;
      },
      geteuid() {
        return -1;
      },
      getegid() {
        return -1;
      },
      getgroups() {
        throw notImplementedError();
      },
      pid: -1,
      ppid: -1,
      umask() {
        throw notImplementedError();
      },
      cwd() {
        throw notImplementedError();
      },
      chdir() {
        throw notImplementedError();
      }
    };
  }
  if (!globalThis.path) {
    globalThis.path = {
      resolve(...parts) {
        return parts.join("/");
      }
    };
  }
  if (!globalThis.crypto) {
    throw new Error("globalThis.crypto is not available, polyfill required (crypto.getRandomValues only)");
  }
  if (!globalThis.performance) {
    throw new Error("globalThis.performance is not available, polyfill required (performance.now only)");
  }
  if (!globalThis.TextEncoder) {
    throw new Error("globalThis.TextEncoder is not available, polyfill required");
  }
  if (!globalThis.TextDecoder) {
    throw new Error("globalThis.TextDecoder is not available, polyfill required");
  }
  const textEncoder = new TextEncoder("utf-8");
  const textDecoder = new TextDecoder("utf-8");
  globalThis.Go = class {
    constructor() {
      this.argv = ["js"];
      this.env = {};
      this.exit = exitCode => {
        if (exitCode !== 0) {
          console.warn("exit code:", exitCode);
        }
      };
      this._exitPromise = new Promise(resolve2 => {
        this._resolveExitPromise = resolve2;
      });
      this._pendingEvent = null;
      this._scheduledTimeouts = new Map();
      this._nextCallbackTimeoutID = 1;
      const setInt64 = (addr, v) => {
        this.mem.setUint32(addr + 0, v, true);
        this.mem.setUint32(addr + 4, Math.floor(v / 4294967296), true);
      };
      const getInt64 = addr => {
        const low = this.mem.getUint32(addr + 0, true);
        const high = this.mem.getInt32(addr + 4, true);
        return low + high * 4294967296;
      };
      const loadValue = addr => {
        const float64Value = this.mem.getFloat64(addr, true);
        if (float64Value === 0) {
          return undefined;
        }
        if (!isNaN(float64Value)) {
          return float64Value;
        }
        const ref = this.mem.getUint32(addr, true);
        return this._values[ref];
      };
      const storeValue = (addr, v) => {
        const nanHead = 2146959360;
        if (typeof v === "number" && v !== 0) {
          if (isNaN(v)) {
            this.mem.setUint32(addr + 4, nanHead, true);
            this.mem.setUint32(addr, 0, true);
            return;
          }
          this.mem.setFloat64(addr, v, true);
          return;
        }
        if (v === undefined) {
          this.mem.setFloat64(addr, 0, true);
          return;
        }
        let id = this._ids.get(v);
        if (id === undefined) {
          id = this._idPool.pop();
          if (id === undefined) {
            id = this._values.length;
          }
          this._values[id] = v;
          this._goRefCounts[id] = 0;
          this._ids.set(v, id);
        }
        this._goRefCounts[id]++;
        let typeFlag = 0;
        switch (typeof v) {
          case "object":
            if (v !== null) {
              typeFlag = 1;
            }
            break;
          case "string":
            typeFlag = 2;
            break;
          case "symbol":
            typeFlag = 3;
            break;
          case "function":
            typeFlag = 4;
            break;
        }
        this.mem.setUint32(addr + 4, nanHead | typeFlag, true);
        this.mem.setUint32(addr, id, true);
      };
      const getBytesFromRef = ref => {
        const dataAddr = getInt64(ref + 0);
        const length = getInt64(ref + 8);
        return new Uint8Array(this._inst.exports.mem.buffer, dataAddr, length);
      };
      const loadSliceOfValues = ref => {
        const dataAddr = getInt64(ref + 0);
        const length = getInt64(ref + 8);
        const values = new Array(length);
        for (let i = 0; i < length; i++) {
          values[i] = loadValue(dataAddr + i * 8);
        }
        return values;
      };
      const loadString = ref => {
        const dataAddr = getInt64(ref + 0);
        const length = getInt64(ref + 8);
        return textDecoder.decode(new DataView(this._inst.exports.mem.buffer, dataAddr, length));
      };
      const callGoTestExport = (a, b) => {
        this._inst.exports.testExport0();
        return this._inst.exports.testExport(a, b);
      };
      const timeOrigin = Date.now() - performance.now();
      this.importObject = {
        _gotest: {
          add: (a, b) => a + b,
          callExport: callGoTestExport
        },
        gojs: {
          "runtime.wasmExit": sp => {
            sp >>>= 0;
            const exitCode = this.mem.getInt32(sp + 8, true);
            this.exited = true;
            delete this._inst;
            delete this._values;
            delete this._goRefCounts;
            delete this._ids;
            delete this._idPool;
            this.exit(exitCode);
          },
          "runtime.wasmWrite": sp => {
            sp >>>= 0;
            const fd = getInt64(sp + 8);
            const offset = getInt64(sp + 16);
            const length = this.mem.getInt32(sp + 24, true);
            fs.writeSync(fd, new Uint8Array(this._inst.exports.mem.buffer, offset, length));
          },
          "runtime.resetMemoryDataView": sp => {
            this.mem = new DataView(this._inst.exports.mem.buffer);
          },
          "runtime.nanotime1": sp => {
            sp >>>= 0;
            setInt64(sp + 8, (timeOrigin + performance.now()) * 1000000);
          },
          "runtime.walltime": sp => {
            sp >>>= 0;
            const msec = new Date().getTime();
            setInt64(sp + 8, msec / 1000);
            this.mem.setInt32(sp + 16, msec % 1000 * 1000000, true);
          },
          "runtime.scheduleTimeoutEvent": sp => {
            sp >>>= 0;
            const timeoutId = this._nextCallbackTimeoutID;
            this._nextCallbackTimeoutID++;
            this._scheduledTimeouts.set(timeoutId, setTimeout(() => {
              this._resume();
              while (this._scheduledTimeouts.has(timeoutId)) {
                console.warn("scheduleTimeoutEvent: missed timeout event");
                this._resume();
              }
            }, getInt64(sp + 8)));
            this.mem.setInt32(sp + 16, timeoutId, true);
          },
          "runtime.clearTimeoutEvent": sp => {
            sp >>>= 0;
            const timeoutId = this.mem.getInt32(sp + 8, true);
            clearTimeout(this._scheduledTimeouts.get(timeoutId));
            this._scheduledTimeouts.delete(timeoutId);
          },
          "runtime.getRandomData": sp => {
            sp >>>= 0;
            crypto.getRandomValues(getBytesFromRef(sp + 8));
          },
          "syscall/js.finalizeRef": sp => {
            sp >>>= 0;
            const id = this.mem.getUint32(sp + 8, true);
            this._goRefCounts[id]--;
            if (this._goRefCounts[id] === 0) {
              const value = this._values[id];
              this._values[id] = null;
              this._ids.delete(value);
              this._idPool.push(id);
            }
          },
          "syscall/js.stringVal": sp => {
            sp >>>= 0;
            storeValue(sp + 24, loadString(sp + 8));
          },
          "syscall/js.valueGet": sp => {
            sp >>>= 0;
            const value = Reflect.get(loadValue(sp + 8), loadString(sp + 16));
            sp = this._inst.exports.getsp() >>> 0;
            storeValue(sp + 32, value);
          },
          "syscall/js.valueSet": sp => {
            sp >>>= 0;
            Reflect.set(loadValue(sp + 8), loadString(sp + 16), loadValue(sp + 32));
          },
          "syscall/js.valueDelete": sp => {
            sp >>>= 0;
            Reflect.deleteProperty(loadValue(sp + 8), loadString(sp + 16));
          },
          "syscall/js.valueIndex": sp => {
            sp >>>= 0;
            storeValue(sp + 24, Reflect.get(loadValue(sp + 8), getInt64(sp + 16)));
          },
          "syscall/js.valueSetIndex": sp => {
            sp >>>= 0;
            Reflect.set(loadValue(sp + 8), getInt64(sp + 16), loadValue(sp + 24));
          },
          "syscall/js.valueCall": sp => {
            sp >>>= 0;
            try {
              const obj = loadValue(sp + 8);
              const method = Reflect.get(obj, loadString(sp + 16));
              const args = loadSliceOfValues(sp + 32);
              const result = Reflect.apply(method, obj, args);
              sp = this._inst.exports.getsp() >>> 0;
              storeValue(sp + 56, result);
              this.mem.setUint8(sp + 64, 1);
            } catch (error) {
              sp = this._inst.exports.getsp() >>> 0;
              storeValue(sp + 56, error);
              this.mem.setUint8(sp + 64, 0);
            }
          },
          "syscall/js.valueInvoke": sp => {
            sp >>>= 0;
            try {
              const fn = loadValue(sp + 8);
              const args = loadSliceOfValues(sp + 16);
              const result = Reflect.apply(fn, undefined, args);
              sp = this._inst.exports.getsp() >>> 0;
              storeValue(sp + 40, result);
              this.mem.setUint8(sp + 48, 1);
            } catch (error) {
              sp = this._inst.exports.getsp() >>> 0;
              storeValue(sp + 40, error);
              this.mem.setUint8(sp + 48, 0);
            }
          },
          "syscall/js.valueNew": sp => {
            sp >>>= 0;
            try {
              const ctor = loadValue(sp + 8);
              const args = loadSliceOfValues(sp + 16);
              const result = Reflect.construct(ctor, args);
              sp = this._inst.exports.getsp() >>> 0;
              storeValue(sp + 40, result);
              this.mem.setUint8(sp + 48, 1);
            } catch (error) {
              sp = this._inst.exports.getsp() >>> 0;
              storeValue(sp + 40, error);
              this.mem.setUint8(sp + 48, 0);
            }
          },
          "syscall/js.valueLength": sp => {
            sp >>>= 0;
            setInt64(sp + 16, parseInt(loadValue(sp + 8).length));
          },
          "syscall/js.valuePrepareString": sp => {
            sp >>>= 0;
            const bytes = textEncoder.encode(String(loadValue(sp + 8)));
            storeValue(sp + 16, bytes);
            setInt64(sp + 24, bytes.length);
          },
          "syscall/js.valueLoadString": sp => {
            sp >>>= 0;
            const str = loadValue(sp + 8);
            getBytesFromRef(sp + 16).set(str);
          },
          "syscall/js.valueInstanceOf": sp => {
            sp >>>= 0;
            this.mem.setUint8(sp + 24, loadValue(sp + 8) instanceof loadValue(sp + 16) ? 1 : 0);
          },
          "syscall/js.copyBytesToGo": sp => {
            sp >>>= 0;
            const dst = getBytesFromRef(sp + 8);
            const src = loadValue(sp + 32);
            if (!(src instanceof Uint8Array) && !(src instanceof Uint8ClampedArray)) {
              this.mem.setUint8(sp + 48, 0);
              return;
            }
            const srcSubarray = src.subarray(0, dst.length);
            dst.set(srcSubarray);
            setInt64(sp + 40, srcSubarray.length);
            this.mem.setUint8(sp + 48, 1);
          },
          "syscall/js.copyBytesToJS": sp => {
            sp >>>= 0;
            const src = loadValue(sp + 8);
            const dst = getBytesFromRef(sp + 16);
            if (!(src instanceof Uint8Array) && !(src instanceof Uint8ClampedArray)) {
              this.mem.setUint8(sp + 48, 0);
              return;
            }
            const dstSubarray = dst.subarray(0, src.length);
            src.set(dstSubarray);
            setInt64(sp + 40, dstSubarray.length);
            this.mem.setUint8(sp + 48, 1);
          },
          debug: value => {
            console.log(value);
          }
        }
      };
    }
    async run(args2) {
      if (!(args2 instanceof WebAssembly.Instance)) {
        throw new Error("Go.run: WebAssembly.Instance expected");
      }
      this._inst = args2;
      this.mem = new DataView(this._inst.exports.mem.buffer);
      this._values = [NaN, 0, null, true, false, globalThis, this];
      this._goRefCounts = new Array(this._values.length).fill(Infinity);
      this._ids = new Map([[0, 1], [null, 2], [true, 3], [false, 4]]);
      this._values[5] = globalThis;
      this._ids.set(globalThis, 5);
      this._values[6] = this;
      this._ids.set(this, 6);
      this._idPool = [];
      this.exited = false;
      let offset = 4096;
      const writeString = str => {
        const strOffset = offset;
        const strBytes = textEncoder.encode(str + "\0");
        new Uint8Array(this.mem.buffer, offset, strBytes.length).set(strBytes);
        offset += strBytes.length;
        if (offset % 8 !== 0) {
          offset += 8 - offset % 8;
        }
        return strOffset;
      };
      const argc = this.argv.length;
      const argvPtrs = [];
      this.argv.forEach(item => {
        argvPtrs.push(writeString(item));
      });
      argvPtrs.push(0);
      const envKeys = Object.keys(this.env).sort();
      envKeys.forEach(item2 => {
        argvPtrs.push(writeString(item2 + "=" + this.env[item2]));
      });
      argvPtrs.push(0);
      const envc = offset;
      argvPtrs.forEach(item3 => {
        this.mem.setUint32(offset, item3, true);
        this.mem.setUint32(offset + 4, 0, true);
        offset += 8;
      });
      const maxDataSize = 12288;
      if (offset >= maxDataSize) {
        throw new Error("total length of command line and environment variables exceeds limit");
      }
      this._inst.exports.run(argc, envc);
      if (this.exited) {
        this._resolveExitPromise();
      }
      await this._exitPromise;
    }
    _resume() {
      if (this.exited) {
        throw new Error("Go program has already exited");
      }
      this._inst.exports.resume();
      if (this.exited) {
        this._resolveExitPromise();
      }
    }
    _makeFuncWrapper(id) {
      const self = this;
      return function () {
        const event = {
          id: id,
          this: this,
          args: arguments
        };
        self._pendingEvent = event;
        self._resume();
        return event.result;
      };
    }
  };
})();
const SmoothProgress = (() => {
  let containerElement = null;
  let barElement = null;
  let currentProgress = 0;
  let targetProgress = 0;
  let animationFrameId = null;
  let hideTimeoutId = null;
  let removeTimeoutId = null;
  let isProgressVisible = false;
  const injectProgressStyles = () => {
    if (document.getElementById("smooth-progress-styles")) {
      return;
    }
    const styleElement = document.createElement("style");
    styleElement.id = "smooth-progress-styles";
    styleElement.textContent = "\n      .smooth-progress-container {\n        position: absolute;\n        left: 0;\n        bottom: 0;\n\n        width: 100%;\n        height: 8px;\n\n        overflow: hidden;\n        pointer-events: none;\n        z-index: 99999;\n\n        background: rgba(15, 23, 42, 0.08);\n\n        opacity: 0;\n        visibility: hidden;\n\n        transition:\n          opacity 220ms ease,\n          visibility 0s linear 220ms;\n      }\n\n      .smooth-progress-container.show {\n        opacity: 1;\n        visibility: visible;\n\n        transition:\n          opacity 160ms ease,\n          visibility 0s linear 0s;\n      }\n\n      .smooth-progress-bar {\n        width: 100%;\n        height: 100%;\n\n        /*\n         * 通过 scaleX 改变视觉长度。\n         * 相比修改 width，transform 通常不会触发页面重新布局。\n         */\n        transform: scaleX(0);\n        transform-origin: left center;\n        will-change: transform;\n\n        background: #168a78;\n        border-radius: 0 3px 3px 0;\n      }\n\n      /*\n       * 用户在系统中开启“减少动态效果”时，\n       * 缩短动画时间，减少不必要的视觉运动。\n       */\n      @media (prefers-reduced-motion: reduce) {\n        .smooth-progress-container {\n          transition-duration: 80ms;\n        }\n      }\n    ";
    document.head.appendChild(styleElement);
  };
  const ensureProgressElements = () => {
    injectProgressStyles();
    if (containerElement && barElement) {
      return;
    }
    containerElement = document.createElement("div");
    containerElement.className = "smooth-progress-container";
    containerElement.setAttribute("role", "progressbar");
    containerElement.setAttribute("aria-valuemin", "0");
    containerElement.setAttribute("aria-valuemax", "100");
    containerElement.setAttribute("aria-valuenow", "0");
    barElement = document.createElement("div");
    barElement.className = "smooth-progress-bar";
    containerElement.appendChild(barElement);
    document.body.appendChild(containerElement);
  };
  const clampProgress = value2 => {
    const number = Number(value2);
    if (!Number.isFinite(number)) {
      return 0;
    }
    return Math.min(Math.max(number, 0), 100);
  };
  const renderProgress = () => {
    if (!barElement || !containerElement) {
      return;
    }
    const progressScale = currentProgress / 100;
    barElement.style.transform = "scaleX(" + progressScale + ")";
    containerElement.setAttribute("aria-valuenow", String(Math.round(currentProgress)));
  };
  const cancelProgressFrame = () => {
    if (animationFrameId === null) {
      return;
    }
    cancelAnimationFrame(animationFrameId);
    animationFrameId = null;
  };
  const clearProgressTimers = () => {
    if (hideTimeoutId !== null) {
      clearTimeout(hideTimeoutId);
      hideTimeoutId = null;
    }
    if (removeTimeoutId !== null) {
      clearTimeout(removeTimeoutId);
      removeTimeoutId = null;
    }
  };
  const animateProgress = () => {
    const progressRemaining = targetProgress - currentProgress;
    if (Math.abs(progressRemaining) < 0.05) {
      currentProgress = targetProgress;
      renderProgress();
      animationFrameId = null;
      return;
    }
    const progressEasing = targetProgress === 100 ? 0.16 : 0.11;
    let progressDelta = progressRemaining * progressEasing;
    if (Math.abs(progressDelta) < 0.08) {
      progressDelta = Math.sign(progressRemaining) * 0.08;
    }
    if (progressRemaining > 0 && currentProgress + progressDelta > targetProgress || progressRemaining < 0 && currentProgress + progressDelta < targetProgress) {
      currentProgress = targetProgress;
    } else {
      currentProgress += progressDelta;
    }
    renderProgress();
    animationFrameId = requestAnimationFrame(animateProgress);
  };
  const scheduleProgressFrame = () => {
    if (animationFrameId !== null) {
      return;
    }
    animationFrameId = requestAnimationFrame(animateProgress);
  };
  const setProgressImmediate = progressValue => {
    currentProgress = clampProgress(progressValue);
    targetProgress = currentProgress;
    renderProgress();
  };
  return {
    showProgress() {
      ensureProgressElements();
      clearProgressTimers();
      cancelProgressFrame();
      isProgressVisible = true;
      setProgressImmediate(0);
      containerElement.classList.add("show");
      requestAnimationFrame(() => {
        if (!isProgressVisible) {
          return;
        }
        targetProgress = 3;
        scheduleProgressFrame();
      });
    },
    setProgressValue(progressValue) {
      ensureProgressElements();
      clearProgressTimers();
      const clampedProgress = clampProgress(progressValue);
      targetProgress = Math.max(targetProgress, clampedProgress);
      if (!isProgressVisible) {
        isProgressVisible = true;
        containerElement.classList.add("show");
      }
      scheduleProgressFrame();
    },
    hideProgress() {
      if (!containerElement || !barElement) {
        return;
      }
      clearProgressTimers();
      isProgressVisible = false;
      targetProgress = 100;
      scheduleProgressFrame();
      hideTimeoutId = window.setTimeout(() => {
        containerElement.classList.remove("show");
        removeTimeoutId = window.setTimeout(() => {
          cancelProgressFrame();
          setProgressImmediate(0);
        }, 240);
      }, 420);
    }
  };
})();
const {
  showProgress,
  setProgressValue,
  hideProgress
} = SmoothProgress;
(function (Scratch) {
  let BlocklyExtensionInjector;
  (() => {
    var webpackModules = {
      138(module, exports, require) {
        'use strict';
        "use strict";

        Object.defineProperty(exports, "__esModule", {
          value: true
        });
        exports.BlocklyInjector = undefined;
        const require2 = require(546);
        const require3 = require(532);
        exports.BlocklyInjector = class {
          extension;
          runtime;
          blockly;
          get availableBlocks() {
            return this.extension.getInfo().blocks?.filter(value3 => typeof value3 != "string").filter(this.isAvailableBlock) ?? [];
          }
          constructor(value4) {
            if (!value4) {
              throw new require2.InjectionError("no extension given.");
            }
            if (!value4.runtime) {
              throw new require2.InjectionError("no runtime found in " + value4.getInfo().id + ".");
            }
            this.runtime = value4.runtime;
            this.extension = value4;
            const result2 = (0, require3.obtainBlockly)(this.runtime);
            if (!result2) {
              console.error("nothing blockliable found.");
            }
            this.blockly = result2;
          }
          findAvaliable(args3) {
            return this.availableBlocks.find(item4 => args3 === this.extension.getInfo().id + "_" + item4.opcode) ?? null;
          }
          isDefinitionAvailable(args4) {
            return this.availableBlocks.length > 0 && this.availableBlocks.some(item5 => args4 === this.extension.getInfo().id + "_" + item5.opcode);
          }
          start() {
            if (!this.blockly) {
              return;
            }
            const bind = this.extension.getInfo.bind(this.extension);
            this.extension.getInfo = () => {
              const bind2 = bind();
              bind2.blocks = bind2.blocks?.filter(value5 => typeof value5 != "string").map(value6 => this.isAvailableBlock(value6) ? this.configMap(value6) : value6) ?? [];
              return this.getInfo(bind2) ?? bind2;
            };
            this.blockly.Blocks = new Proxy(this.blockly.Blocks, {
              set: (value7, arg2, arg3) => {
                const value8 = arg3;
                if (this.isDefinitionAvailable(arg2)) {
                  const init = value8.init;
                  const value9 = this;
                  value8.init = function () {
                    init?.call(this);
                    const avaliable = value9.findAvaliable(arg2);
                    if (avaliable) {
                      value9.init(this, avaliable);
                      value9.inject(this, avaliable);
                    }
                  };
                }
                return Reflect.set(value7, arg2, value8);
              }
            });
          }
        };
      },
      546(module2, exports2) {
        'use strict';

        Object.defineProperty(exports2, "__esModule", {
          value: true
        });
        exports2.InjectionError = undefined;
        class extensionClass extends Error {}
        exports2.InjectionError = extensionClass;
      },
      532(module3, exports3) {
        'use strict';
        "use strict";

        function attachShadow(block, connection, type, blockly, defaultValue = "") {
          if (type === "number" || type === "string") {
            const blockType = type === "number" ? "math_number" : "text";
            blockly.Events.disable();
            const shadowBlock = block.workspace.newBlock(blockType);
            try {
              if (type === "number") {
                shadowBlock.setFieldValue(defaultValue, "NUM");
              } else {
                shadowBlock.setFieldValue(defaultValue, "TEXT");
              }
              shadowBlock.setShadow(true);
              if (!block.isInsertionMarker()) {
                shadowBlock.initSvg();
                shadowBlock.render(false);
              }
            } finally {
              blockly.Events.enable();
            }
            if (blockly.Events.isEnabled()) {
              blockly.Events.fire(new blockly.Events.BlockCreate(shadowBlock));
            }
            shadowBlock.outputConnection?.connect(connection.connection);
          }
        }
        Object.defineProperty(exports3, "__esModule", {
          value: true
        });
        exports3.attachShadow = attachShadow;
        exports3.appendArgumentInput = async function (block, name, label, blockly, value) {
          return new Promise(resolve3 => {
            const input = block.appendValueInput(name).appendField(label);
            attachShadow(block, input, "string", blockly, String(value));
            setTimeout(() => {
              input.setVisible(false);
              block.render();
              resolve3(input);
            }, 0);
          });
        };
        exports3.obtainBlockly = function (arg) {
          return (arg?.scratchBlocks || arg?.vm.scratchBlocks || arg?.vm.runtime?.scratchBlocks || window.ScratchBlocks) ?? null;
        };
      },
      486(module4, exports4, require4) {
        'use strict';
        "use strict";

        Object.defineProperty(exports4, "__esModule", {
          value: true
        });
        const require42 = require4(138);
        const require43 = require4(532);
        class extensionClass2 extends require42.BlocklyInjector {
          isAvailableBlock(args5) {
            return Object.hasOwn(args5, "fields");
          }
          configMap(args6) {
            return args6;
          }
          getInfo(args7) {
            return args7;
          }
          inject(args8, arg22) {
            for (const [value10, value11] of Object.entries(arg22.fields)) {
              (0, require43.appendArgumentInput)(args8, value10, value10, this.blockly, value11);
            }
          }
          init() {}
        }
        exports4.default = extensionClass2;
      },
      46(module5, exports5, require5) {
        'use strict';

        var importDefault = this && this.__importDefault || function (mod) {
          if (mod && mod.__esModule) {
            return mod;
          } else {
            return {
              default: mod
            };
          }
        };
        Object.defineProperty(exports5, "__esModule", {
          value: true
        });
        exports5.default = undefined;
        var require52 = require5(486);
        Object.defineProperty(exports5, "default", {
          enumerable: true,
          get: function () {
            return importDefault(require52).default;
          }
        });
      }
    };
    var moduleCache = {};
    var requireModule = function requireModuleInner(moduleId) {
      var cachedModule = moduleCache[moduleId];
      if (cachedModule !== undefined) {
        return cachedModule.exports;
      }
      var moduleObject = moduleCache[moduleId] = {
        exports: {}
      };
      webpackModules[moduleId].call(moduleObject.exports, moduleObject, moduleObject.exports, requireModuleInner);
      return moduleObject.exports;
    }(46);
    BlocklyExtensionInjector = requireModule.default;
  })();
  const platformAdapter = {
    name: "02engine",
    wasmPath: "/api/wasm/file/02engine",
    getWorkID() {
      const encoder = new TextEncoder();
      const projectJson = window.Scratch.vm.toJSON();
      const projectSignature = window.Scratch.vm.getProjectSignature();
      const projectBytes = encoder.encode(projectJson);
      window.crypto.subtle.digest("SHA-256", projectBytes).then(hashBuffer => {
        const hashBytes = Array.from(new Uint8Array(hashBuffer));
      });
      return projectSignature;
    },
    hash: "",
    backgroudTask() {
      if (!window.SHANGCLOUD_APP_ID || typeof window.SHANGCLOUD_APP_ID != "string") {
        return;
      }
      const projectJson = window.Scratch.vm.toJSON();
      const encoder = new TextEncoder();
      const projectBytes = encoder.encode(projectJson);
      window.Scratch.vm.getProjectSignature();
      window.crypto.subtle.digest("SHA-256", projectBytes).then(hashBuffer => {
        const hashBytes2 = Array.from(new Uint8Array(hashBuffer));
        const hashHex2 = hashBytes2.map(item6 => item6.toString(16).padStart(2, "0")).join("");
        if (hashHex2 != this.hash) {
          fetch("/api/deverloper/" + window.SHANGCLOUD_APP_ID + "/bind/02engine/" + window.Scratch.vm.getProjectSignature() + "/hash", {
            method: "POST",
            headers: {
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              hash: hashHex2
            }),
            credentials: true
          });
        }
      }).catch(error3 => {
        console.error("[02engine] backgroudTask failed:", error3);
      });
    }
  };
  "use strict";
  function bytesToBase64(bytes) {
    let binary = "";
    for (let index = 0; index < bytes.length; index++) {
      binary += String.fromCharCode(bytes[index]);
    }
    return btoa(binary);
  }
  if (console._log) {
    window.location.href = "about:blank";
  }
  const goRuntime = new globalThis.Go();
  goRuntime.env = goRuntime.env || {};
  let exchangeKeyBytes = crypto.getRandomValues(new Uint8Array(32));
  goRuntime.env.EXCHANGE_KEY = bytesToBase64(exchangeKeyBytes);
  let exchangeKeyPromise = null;
  crypto.subtle.importKey("raw", crypto.getRandomValues(new Uint8Array(32)), {
    name: "AES-GCM"
  }, false, ["encrypt", "decrypt"]).then(result3 => {
    window.DEBUG_EXCHANGE_KEY = result3;
  });
  const API_BASE_URL = "https://api.yearnstudio.cn";
  const EXTENSION_VERSION = "1.1.2";
  let antiDebugLoopDisabled = true;
  let currentUserUid = null;
  let currentUserNickname = null;
  let currentRoomId = "";
  let latencyMs = 0;
  let lastRequestSuccess = true;
  let lastErrorMessage = "";
  let hostedVarNames = new Set();
  let hostedVarValues = {};
  let spriteByUid = new Map();
  let autoDeleteClones = false;
  let interpolatedVarNames = new Set();
  let varInterpolationTargets = {};
  let interpolatedVarsByUid = {};
  let interpolationFrameId = null;
  let lastInterpolationTime = 0;
  const interpolationSmoothing = 0.15;
  const interpolationSnapThreshold = 200;
  function setVariableValue(target, name, value) {
    for (const varId in target.variables) {
      const variable = target.variables[varId];
      if (variable.name === name && variable.type === "") {
        variable.value = value;
        return true;
      }
    }
    return false;
  }
  function startInterpolationLoop() {
    if (interpolationFrameId !== null) {
      return;
    }
    lastInterpolationTime = performance.now();
    function step(frameTime) {
      const deltaMs = frameTime - lastInterpolationTime;
      lastInterpolationTime = frameTime;
      const smoothing = 1 - Math.pow(1 - interpolationSmoothing, deltaMs / 16.67);
      let activeCount = 0;
      for (const uid in varInterpolationTargets) {
        let targetSprite = spriteByUid.get(uid);
        if (!targetSprite) {
          continue;
        }
        const clones = targetSprite.sprite ? targetSprite.sprite.clones : null;
        if (clones && !clones.includes(targetSprite)) {
          targetSprite = clones.find(clone => clone._mmoUid === uid) || null;
          if (targetSprite) {
            spriteByUid.set(uid, targetSprite);
          } else {
            continue;
          }
        }
        const vars = varInterpolationTargets[uid];
        for (const varName in vars) {
          const record = vars[varName];
          const diff = record.target - record.current;
          if (Math.abs(diff) <= 0.001) {
            record.current = record.target;
            continue;
          }
          activeCount++;
          let factor = smoothing;
          if (Math.abs(diff) > 50) {
            factor = Math.min(smoothing * (Math.abs(diff) / 50), 0.8);
          }
          record.current += diff * factor;
          if (Math.abs(diff * factor) > 0.001) {
            setVariableValue(targetSprite, varName, record.current);
          }
        }
      }
      if (activeCount > 0 && window._mmoConnected) {
        interpolationFrameId = requestAnimationFrame(step);
      } else {
        interpolationFrameId = null;
      }
    }
    interpolationFrameId = requestAnimationFrame(step);
  }
  async function buildSignedPayload(method, payload) {
    const encoder = new TextEncoder();
    let payloadText = typeof payload === "string" ? payload : JSON.stringify(payload);
    if (payloadText === undefined) {
      payloadText = "";
    }
    const digest = await crypto.subtle.digest("SHA-256", encoder.encode(payloadText));
    const metaJson = JSON.stringify({
      method: method,
      payloadHash: bytesToBase64(new Uint8Array(digest)),
      timestamp: Date.now(),
      nonce: bytesToBase64(crypto.getRandomValues(new Uint8Array(12)))
    });
    const iv = crypto.getRandomValues(new Uint8Array(12));
    if (!exchangeKeyPromise) {
      exchangeKeyPromise = await crypto.subtle.importKey("raw", exchangeKeyBytes, {
        name: "AES-GCM"
      }, false, ["encrypt"]);
    }
    const key = exchangeKeyPromise;
    const encrypted = await crypto.subtle.encrypt({
      name: "AES-GCM",
      iv: iv
    }, key, encoder.encode(metaJson));
    return {
      payload: payloadText,
      signature: bytesToBase64(new Uint8Array(encrypted)),
      iv: bytesToBase64(iv)
    };
  }
  async function callWasmEngine(method, payload) {
    const data = payload;
    const signedPayload = await buildSignedPayload(method, data);
    const wasmCall = window.ShangCloudWasmCall;
    if (typeof wasmCall !== "function") {
      console.error("Wasm 引擎未就绪");
      throw new Error("请先初始化扩展");
    }
    try {
      const result = await wasmCall(method, signedPayload.payload, signedPayload.signature, signedPayload.iv);
      if (result === -1 || result === -2) {
        console.error("Wasm 内部校验失败或执行异常:", result);
        return null;
      }
      return result;
    } catch (error) {
      console.error("调用 Wasm 时发生异步错误:", error);
      throw error;
    }
  }
  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
  async function backgroundTaskLoop() {
    while (true) {
      try {
        platformAdapter.backgroudTask();
      } catch (error) {
        console.error("后台任务执行出错:", error);
      }
      await delay(500);
    }
  }
  let lastProgress = 0;
  let progressVisible = false;
  function updateShownProgress(progress) {
    if (progress >= 100) {
      lastProgress = 100;
      hideProgress();
    }
    if (lastProgress == 0) {
      if (progressVisible) {
        showProgress();
      }
    }
    lastProgress = progress;
    if (progressVisible) {
      setProgressValue(progress);
    }
  }
  window.shangcloudUpdateProgress = updateShownProgress;
  function onExtensionLoad() {
    console.log("ShangCloud扩展已加载");
    let workId = null;
    const pathname = window.location.pathname;
    const actualWorkId = platformAdapter.getWorkID();
    if (actualWorkId != workId) {
      console.error("ShangCloud扩展加载时出错: 项目ID不一致");
    }
    if (platformAdapter.backgroudTask && typeof platformAdapter.backgroudTask === "function") {
      backgroundTaskLoop();
    }
    fetch(API_BASE_URL + "/api/extension/update", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        extension_id: "shangcloud",
        extension_version: EXTENSION_VERSION,
        work_id: workId,
        path: pathname,
        platform: platformAdapter.name
      })
    }).then(result4 => result4.json()).then(result5 => {
      if (result5.update) {
        console.log("[ShangCloud]扩展有更新, 最新版本为：" + result5.version);
        if (extensionInstance) {
          extensionInstance.showAchievement({
            TITLE: "更新提示",
            DESC: "扩展有更新，最新版本为：" + result5.version + "，请及时更新",
            STYLE: "warning"
          });
        }
        return;
      } else {
        console.log("[ShangCloud]扩展已是最新版本");
      }
    }).catch(error4 => console.error("[ShangCloud]扩展加载时出错: ", error4));
    fetch(API_BASE_URL + "/api/info/me", {
      method: "POST",
      credentials: "include"
    }).then(result6 => result6.json()).then(result7 => {
      if (!result7.data) {
        console.warn("[ShangCloud]用户未登录ShangCloud网页");
        return;
      } else {
        currentUserNickname = result7.data.nickname;
        currentUserUid = result7.data.uid;
      }
    }).catch(error5 => console.error("[ShangCloud]扩展获取用户登录状态出错: ", error5));
  }
  if (!antiDebugLoopDisabled) {
    setInterval(() => {
      (function () {
        return false;
      }).constructor("debugger").call();
      console.clear();
      if (console._clear) {
        console._clear();
      }
    }, 200);
  }
  onExtensionLoad();
  let wasmInitialized = false;
  let wasmLoading = false;
  let extensionInstance = null;
  window.addEventListener("message", async event2 => {
    if (event2.origin !== API_BASE_URL) {
      return;
    }
    if (typeof event2.data !== "string") {
      return;
    }
    if (event2.data.startsWith("InitSuccess:")) {
      wasmInitialized = true;
      if (extensionInstance) {
        const fn2 = () => {
          if (typeof window.ShangCloudWasmCall === "function") {
            extensionInstance.fedcm();
          } else {
            setTimeout(fn2, 50);
          }
        };
        fn2();
      }
    }
  }, false);
  class ShangCloudExtension {
    controller = new AbortController();
    isEditor = location.pathname.includes("editor");
    getInfo() {
      return {
        id: "shangcloud",
        name: "ShangCloud 云变量",
        color1: "#4CAF50",
        color2: "#388E3C",
        docsURI: "https://doc.yearnstudio.cn",
        blocks: [{
          blockType: Scratch.BlockType.LABEL,
          text: "扩展设置"
        }, {
          opcode: "setClientID",
          blockType: Scratch.BlockType.COMMAND,
          text: "设置应用ID [CLIENT_ID]",
          arguments: {
            CLIENT_ID: {
              type: Scratch.ArgumentType.STRING,
              default: ""
            }
          },
          fields: {
            secret: Math.random()
          }
        }, {
          opcode: "loadWasm",
          blockType: Scratch.BlockType.COMMAND,
          text: "初始化扩展",
          arguments: {},
          fields: {
            secret: Math.random()
          }
        }, {
          opcode: "tryLogin",
          blockType: Scratch.BlockType.COMMAND,
          text: "尝试获取用户授权",
          arguments: {
            CLIENT_ID: {
              type: Scratch.ArgumentType.STRING,
              default: ""
            }
          },
          fields: {
            secret: Math.random()
          }
        }, {
          blockType: Scratch.BlockType.LABEL,
          text: "初始化状态判断"
        }, {
          opcode: "wasmLoadProcess",
          blockType: Scratch.BlockType.REPORTER,
          text: "初始化进度"
        }, {
          opcode: "setProgressBar",
          blockType: Scratch.BlockType.COMMAND,
          text: "设置加载进度条 [STATUS]",
          arguments: {
            STATUS: {
              type: Scratch.ArgumentType.STRING,
              menu: "trueOrFalse"
            }
          }
        }, {
          opcode: "isWasmLoaded",
          blockType: Scratch.BlockType.BOOLEAN,
          text: "初始化是否完成",
          disableMonitor: true,
          arguments: {},
          fields: {
            secret: Math.random()
          }
        }, {
          opcode: "loginStatusBool",
          blockType: Scratch.BlockType.BOOLEAN,
          disableMonitor: true,
          text: "用户是否授权",
          fields: {
            secret: Math.random()
          }
        }, {
          opcode: "isTokenValid",
          blockType: Scratch.BlockType.BOOLEAN,
          disableMonitor: true,
          text: "登录令牌是否在有效期内",
          arguments: {},
          fields: {
            secret: Math.random()
          }
        }, {
          opcode: "refreshToken",
          blockType: Scratch.BlockType.BOOLEAN,
          disableMonitor: true,
          text: "刷新登录令牌",
          arguments: {},
          fields: {
            secret: Math.random()
          }
        }, {
          opcode: "whenInitialized",
          blockType: Scratch.BlockType.HAT,
          text: "当初始化完成",
          arguments: {}
        }, "---", {
          blockType: Scratch.BlockType.LABEL,
          text: "快速获取用户信息"
        }, {
          opcode: "getUserInfo",
          blockType: Scratch.BlockType.COMMAND,
          text: "刷新访问用户信息",
          arguments: {}
        }, {
          opcode: "userUid",
          blockType: Scratch.BlockType.REPORTER,
          text: "访问用户ID"
        }, {
          opcode: "userNickname",
          blockType: Scratch.BlockType.REPORTER,
          text: "访问用户昵称"
        }, "---", {
          blockType: Scratch.BlockType.LABEL,
          text: "云变量操作"
        }, {
          opcode: "writeVar",
          blockType: Scratch.BlockType.COMMAND,
          text: "给云变量 [KEY] 赋值 [VALUE]",
          arguments: {
            KEY: {
              type: Scratch.ArgumentType.STRING,
              default: "temp"
            },
            VALUE: {
              type: Scratch.ArgumentType.STRING,
              default: "1"
            }
          },
          fields: {
            secret: Math.random()
          }
        }, {
          opcode: "getVar",
          blockType: Scratch.BlockType.REPORTER,
          text: "读取云变量 [KEY] 的值",
          arguments: {
            KEY: {
              type: Scratch.ArgumentType.STRING,
              default: "temp"
            }
          },
          fields: {
            secret: Math.random()
          }
        }, {
          opcode: "delVar",
          blockType: Scratch.BlockType.COMMAND,
          text: "删除云变量 [KEY]",
          arguments: {
            KEY: {
              type: Scratch.ArgumentType.STRING,
              default: "temp"
            }
          },
          fields: {
            secret: Math.random()
          }
        }, "---", {
          blockType: Scratch.BlockType.LABEL,
          text: "多人联机 (MMO)"
        }, {
          opcode: "newRoom",
          blockType: Scratch.BlockType.COMMAND,
          text: "创建联机房间",
          arguments: {},
          fields: {
            secret: Math.random()
          }
        }, {
          opcode: "joinRoom",
          blockType: Scratch.BlockType.COMMAND,
          text: "加入房间 [ROOM_ID]",
          arguments: {
            ROOM_ID: {
              type: Scratch.ArgumentType.STRING,
              default: ""
            }
          },
          fields: {
            secret: Math.random()
          }
        }, {
          opcode: "setMultiLogin",
          blockType: Scratch.BlockType.COMMAND,
          text: "设置一号多登 [ALLOW]",
          arguments: {
            ALLOW: {
              type: Scratch.ArgumentType.STRING,
              menu: "multiLoginMenu"
            }
          },
          fields: {
            secret: Math.random()
          }
        }, {
          opcode: "setRoomData",
          blockType: Scratch.BlockType.COMMAND,
          text: "设置房间数据 [KEY] 为 [VALUE] 类型 [TYPE]",
          arguments: {
            KEY: {
              type: Scratch.ArgumentType.STRING,
              default: "level"
            },
            VALUE: {
              type: Scratch.ArgumentType.STRING,
              default: "1"
            },
            TYPE: {
              type: Scratch.ArgumentType.STRING,
              menu: "dataTypeMenu"
            }
          },
          fields: {
            secret: Math.random()
          }
        }, {
          opcode: "getRoomData",
          blockType: Scratch.BlockType.REPORTER,
          text: "房间数据 [KEY]",
          arguments: {
            KEY: {
              type: Scratch.ArgumentType.STRING,
              default: "level"
            }
          },
          fields: {
            secret: Math.random()
          }
        }, {
          opcode: "deleteRoomData",
          blockType: Scratch.BlockType.COMMAND,
          text: "删除房间数据 [KEY]",
          arguments: {
            KEY: {
              type: Scratch.ArgumentType.STRING,
              default: "level"
            }
          },
          fields: {
            secret: Math.random()
          }
        }, {
          opcode: "kickPlayer",
          blockType: Scratch.BlockType.COMMAND,
          text: "强制踢出用户 [UID]",
          arguments: {
            UID: {
              type: Scratch.ArgumentType.STRING,
              default: ""
            }
          },
          fields: {
            secret: Math.random()
          }
        }, {
          opcode: "leaveRoom",
          blockType: Scratch.BlockType.COMMAND,
          text: "退出房间",
          fields: {
            secret: Math.random()
          }
        }, {
          opcode: "reconnectMmo",
          blockType: Scratch.BlockType.COMMAND,
          text: "重连",
          fields: {
            secret: Math.random()
          }
        }, {
          opcode: "mmoLastSuccess",
          blockType: Scratch.BlockType.BOOLEAN,
          text: "操作是否成功"
        }, {
          opcode: "mmoLastError",
          blockType: Scratch.BlockType.REPORTER,
          text: "错误原因"
        }, {
          opcode: "mmoRoomId",
          blockType: Scratch.BlockType.REPORTER,
          text: "当前房间ID"
        }, {
          opcode: "mmoLatency",
          blockType: Scratch.BlockType.REPORTER,
          text: "当前延迟(ms)"
        }, "---", {
          opcode: "sendBroadcast",
          blockType: Scratch.BlockType.COMMAND,
          text: "发送消息 [MESSAGE] 附加参数 [EXTRA]",
          arguments: {
            MESSAGE: {
              type: Scratch.ArgumentType.STRING,
              default: "hello"
            },
            EXTRA: {
              type: Scratch.ArgumentType.STRING,
              default: ""
            }
          },
          fields: {
            secret: Math.random()
          }
        }, {
          opcode: "whenMsgReceived",
          blockType: Scratch.BlockType.EVENT,
          text: "当收到消息时",
          isEdgeActivated: false,
          func: "whenMsgReceived"
        }, {
          opcode: "getMsgSenderUid",
          blockType: Scratch.BlockType.REPORTER,
          text: "消息发送者UID",
          disableMonitor: true
        }, {
          opcode: "getMsgContent",
          blockType: Scratch.BlockType.REPORTER,
          text: "消息内容",
          disableMonitor: true
        }, {
          opcode: "getMsgExtra",
          blockType: Scratch.BlockType.REPORTER,
          text: "消息附加内容",
          disableMonitor: true
        }, "---", {
          blockType: Scratch.BlockType.LABEL,
          text: "房间成员"
        }, {
          opcode: "mmoRoomUserCount",
          blockType: Scratch.BlockType.REPORTER,
          text: "房间人数"
        }, {
          opcode: "mmoQueryRoomUserCount",
          blockType: Scratch.BlockType.REPORTER,
          text: "房间 [ROOM_ID] 的人数",
          arguments: {
            ROOM_ID: {
              type: Scratch.ArgumentType.STRING,
              default: ""
            }
          }
        }, {
          opcode: "mmoOnJoin",
          blockType: Scratch.BlockType.HAT,
          text: "当我加入房间时",
          isEdgeActivated: true
        }, {
          opcode: "mmoOnDisconnect",
          blockType: Scratch.BlockType.HAT,
          text: "当连接断开时",
          isEdgeActivated: false
        }, {
          opcode: "mmoIsConnected",
          blockType: Scratch.BlockType.BOOLEAN,
          text: "已连接到MMO"
        }, {
          opcode: "mmoMyUid",
          blockType: Scratch.BlockType.REPORTER,
          text: "我在房间中的UID"
        }, {
          opcode: "getMemberList",
          blockType: Scratch.BlockType.REPORTER,
          text: "房间成员列表(JSON)"
        }, {
          opcode: "membersToList",
          blockType: Scratch.BlockType.COMMAND,
          text: "将成员列表写入 [LIST] (uid|昵称)",
          arguments: {
            LIST: {
              type: Scratch.ArgumentType.STRING,
              default: "列表1"
            }
          }
        }, "---", {
          opcode: "whenMemberJoined",
          blockType: Scratch.BlockType.HAT,
          text: "当有成员加入时",
          isEdgeActivated: false
        }, {
          opcode: "getJoinedMemberUid",
          blockType: Scratch.BlockType.REPORTER,
          text: "加入成员的UID",
          disableMonitor: true
        }, {
          opcode: "getJoinedMemberNickname",
          blockType: Scratch.BlockType.REPORTER,
          text: "加入成员的昵称",
          disableMonitor: true
        }, "---", {
          opcode: "whenMemberLeft",
          blockType: Scratch.BlockType.HAT,
          text: "当有成员离开时",
          isEdgeActivated: false
        }, {
          opcode: "getLeftMemberUid",
          blockType: Scratch.BlockType.REPORTER,
          text: "离开成员的UID",
          disableMonitor: true
        }, "---", {
          blockType: Scratch.BlockType.LABEL,
          text: "同步变量"
        }, {
          opcode: "hostSyncVar",
          blockType: Scratch.BlockType.COMMAND,
          text: "托管同步变量 [VAR_NAME]",
          arguments: {
            VAR_NAME: {
              type: Scratch.ArgumentType.STRING,
              default: "我的变量"
            }
          },
          fields: {
            secret: Math.random()
          }
        }, {
          opcode: "hostInterpSyncVar",
          blockType: Scratch.BlockType.COMMAND,
          text: "托管 插帧 同步变量 [VAR_NAME]",
          arguments: {
            VAR_NAME: {
              type: Scratch.ArgumentType.STRING,
              default: "x"
            }
          },
          fields: {
            secret: Math.random()
          }
        }, {
          opcode: "unhostSyncVar",
          blockType: Scratch.BlockType.COMMAND,
          text: "取消托管 [VAR_NAME]",
          arguments: {
            VAR_NAME: {
              type: Scratch.ArgumentType.STRING,
              default: "我的变量"
            }
          },
          fields: {
            secret: Math.random()
          }
        }, {
          opcode: "getSyncVar",
          blockType: Scratch.BlockType.REPORTER,
          text: "用户 [UID] 的同步变量 [VAR_NAME]",
          arguments: {
            UID: {
              type: Scratch.ArgumentType.STRING,
              default: ""
            },
            VAR_NAME: {
              type: Scratch.ArgumentType.STRING,
              default: "我的变量"
            }
          }
        }, "---", {
          blockType: Scratch.BlockType.LABEL,
          text: "玩家克隆"
        }, {
          opcode: "cloneForUid",
          blockType: Scratch.BlockType.COMMAND,
          text: "以用户 [UID] 的同步数据克隆自己",
          arguments: {
            UID: {
              type: Scratch.ArgumentType.STRING,
              default: ""
            }
          }
        }, {
          opcode: "cloneAllMembers",
          blockType: Scratch.BlockType.COMMAND,
          text: "克隆当前房间内的所有玩家"
        }, {
          opcode: "whenPlayerStateChanged",
          blockType: Scratch.BlockType.HAT,
          text: "当玩家状态变化时",
          isEdgeActivated: false
        }, {
          opcode: "getCloneUid",
          blockType: Scratch.BlockType.REPORTER,
          text: "当前克隆体对应的UID",
          disableMonitor: true
        }, {
          opcode: "isPlayerClone",
          blockType: Scratch.BlockType.BOOLEAN,
          text: "是其他玩家的克隆体？",
          disableMonitor: true
        }, {
          opcode: "setAutoDeleteOnLeave",
          blockType: Scratch.BlockType.COMMAND,
          text: "当玩家离开时 [ACTION] 克隆体",
          arguments: {
            ACTION: {
              type: Scratch.ArgumentType.STRING,
              menu: "autoDeleteMenu"
            }
          }
        }, "---", {
          blockType: Scratch.BlockType.LABEL,
          text: "匹配大厅"
        }, {
          opcode: "registerToLobby",
          blockType: Scratch.BlockType.COMMAND,
          text: "注册当前房间到大厅 [LOBBY_ID]",
          arguments: {
            LOBBY_ID: {
              type: Scratch.ArgumentType.STRING,
              default: ""
            }
          },
          fields: {
            secret: Math.random()
          }
        }, {
          opcode: "unregisterFromLobby",
          blockType: Scratch.BlockType.COMMAND,
          text: "从大厅 [LOBBY_ID] 撤出当前房间",
          arguments: {
            LOBBY_ID: {
              type: Scratch.ArgumentType.STRING,
              default: ""
            }
          },
          fields: {
            secret: Math.random()
          }
        }, {
          opcode: "lobbyRooms",
          blockType: Scratch.BlockType.REPORTER,
          text: "大厅 [LOBBY_ID] 的房间列表 [SORT_ORDER] [SEARCH_TOGGLE] 关键词 [SEARCH_VALUE]",
          arguments: {
            LOBBY_ID: {
              type: Scratch.ArgumentType.STRING,
              default: ""
            },
            SORT_ORDER: {
              type: Scratch.ArgumentType.STRING,
              menu: "sortOrderMenu"
            },
            SEARCH_TOGGLE: {
              type: Scratch.ArgumentType.STRING,
              menu: "searchToggleMenu"
            },
            SEARCH_VALUE: {
              type: Scratch.ArgumentType.STRING,
              default: ""
            }
          },
          fields: {
            secret: Math.random()
          }
        }, {
          opcode: "allLobbies",
          blockType: Scratch.BlockType.REPORTER,
          text: "获取所有大厅",
          fields: {
            secret: Math.random()
          }
        }, "---", {
          blockType: Scratch.BlockType.LABEL,
          text: "UI 效果"
        }, {
          opcode: "showAchievement",
          blockType: Scratch.BlockType.COMMAND,
          text: "展示获得成就动画 [STYLE] 名称 [TITLE] 描述 [DESC]",
          arguments: {
            STYLE: {
              type: Scratch.ArgumentType.STRING,
              menu: "achievementStyleMenu"
            },
            TITLE: {
              type: Scratch.ArgumentType.STRING,
              default: "初次登录"
            },
            DESC: {
              type: Scratch.ArgumentType.STRING,
              default: "恭喜你第一次登录了游戏！"
            }
          }
        }, {
          opcode: "unlockAchievement",
          blockType: Scratch.BlockType.COMMAND,
          text: "解锁成就 [KEY] 动画 [STYLE]",
          arguments: {
            KEY: {
              type: Scratch.ArgumentType.STRING,
              default: "first_login"
            },
            STYLE: {
              type: Scratch.ArgumentType.STRING,
              menu: "achievementStyleMenu"
            }
          },
          fields: {
            secret: Math.random()
          }
        }, "---", {
          blockType: Scratch.BlockType.LABEL,
          text: "开发人员功能"
        }, {
          opcode: "fedcm",
          blockType: Scratch.BlockType.COMMAND,
          text: "(开发人员)调用fedcm",
          arguments: {},
          fields: {
            secret: Math.random()
          }
        }, {
          opcode: "getWorkId",
          blockType: Scratch.BlockType.REPORTER,
          text: "(开发人员)获取作品ID",
          arguments: {}
        }],
        menus: {
          trueOrFalse: {
            acceptReporters: false,
            items: [{
              text: "开启",
              value: "true"
            }, {
              text: "关闭",
              value: "false"
            }]
          },
          multiLoginMenu: {
            acceptReporters: false,
            items: [{
              text: "允许",
              value: "true"
            }, {
              text: "不允许",
              value: "false"
            }]
          },
          dataTypeMenu: {
            acceptReporters: false,
            items: [{
              text: "数字",
              value: "number"
            }, {
              text: "字符串",
              value: "string"
            }, {
              text: "布尔",
              value: "boolean"
            }]
          },
          autoDeleteMenu: {
            acceptReporters: false,
            items: [{
              text: "自动删除",
              value: "true"
            }, {
              text: "不删除",
              value: "false"
            }]
          },
          sortOrderMenu: {
            acceptReporters: false,
            items: [{
              text: "升序",
              value: "asc"
            }, {
              text: "降序",
              value: "desc"
            }]
          },
          searchToggleMenu: {
            acceptReporters: false,
            items: [{
              text: "不搜索",
              value: "off"
            }, {
              text: "搜索",
              value: "on"
            }]
          },
          achievementStyleMenu: {
            acceptReporters: false,
            items: [{
              text: "经典",
              value: "classic"
            }, {
              text: "极简",
              value: "minimal"
            }, {
              text: "像素风",
              value: "pixel"
            }, {
              text: "赛博朋克",
              value: "cyber"
            }, {
              text: "中央弹出",
              value: "center"
            }, {
              text: "底部横幅",
              value: "banner"
            }, {
              text: "Xbox",
              value: "xbox"
            }, {
              text: "Steam",
              value: "steam"
            }, {
              text: "RPG卷轴",
              value: "scroll"
            }, {
              text: "彩虹",
              value: "rainbow"
            }, {
              text: "毛玻璃",
              value: "glass"
            }, {
              text: "暗黑",
              value: "dark"
            }, {
              text: "复古",
              value: "retro"
            }, {
              text: "紫晶",
              value: "amethyst"
            }, {
              text: "极光",
              value: "aurora"
            }, {
              text: "糖果",
              value: "candy"
            }, {
              text: "海洋",
              value: "ocean"
            }, {
              text: "烈焰",
              value: "fire"
            }, {
              text: "樱花",
              value: "sakura"
            }, {
              text: "霓虹",
              value: "neon"
            }, {
              text: "矩阵",
              value: "matrix"
            }, {
              text: "日落",
              value: "sunset"
            }, {
              text: "冰霜",
              value: "ice"
            }, {
              text: "黄金",
              value: "gold"
            }, {
              text: "漫画",
              value: "comic"
            }, {
              text: "终端",
              value: "terminal"
            }, {
              text: "禅意",
              value: "zen"
            }, {
              text: "iOS通知",
              value: "notification"
            }, {
              text: "翡翠",
              value: "emerald"
            }, {
              text: "血月",
              value: "bloodmoon"
            }, {
              text: "警告",
              value: "warning"
            }]
          }
        }
      };
    }
    isWasmLoaded() {
      return wasmInitialized;
    }
    wasmLoadProcess() {
      return lastProgress;
    }
    loadWasm() {
      if (!window.SHANGCLOUD_APP_ID) {
        this.showAchievement({
          TITLE: "提示",
          DESC: "需要先填写应用ID",
          STYLE: "warning"
        });
        return;
      }
      if (wasmLoading) {
        console.log("请勿重复初始化");
        return;
      }
      wasmLoading = true;
      lastProgress = 0;
      showProgress();
      fetch(API_BASE_URL + platformAdapter.wasmPath).then(response => {
        const reader = response.body.getReader();
        const contentLength = 10500000;
        console.log("Content-Length = ", contentLength);
        let receivedBytes = 0;
        let chunks = [];
        const readNextChunk = () => {
          return reader.read().then(({
            done: done,
            value: chunkValue
          }) => {
            if (done) {
              let wasmBytes = new Uint8Array(receivedBytes);
              let offset = 0;
              for (let chunk of chunks) {
                wasmBytes.set(chunk, offset);
                offset += chunk.length;
              }
              return wasmBytes;
            }
            chunks.push(chunkValue);
            receivedBytes += chunkValue.length;
            console.log("已接收: ", receivedBytes);
            if (contentLength) {
              const progress = Math.round(receivedBytes / contentLength * 100 * 0.95 * 10) / 10;
              updateShownProgress(progress);
            }
            return readNextChunk();
          });
        };
        return readNextChunk();
      }).then(wasmBuffer => {
        updateShownProgress(95);
        return WebAssembly.instantiate(wasmBuffer, goRuntime.importObject);
      }).then(wasmInstance => {
        updateShownProgress(96);
        return goRuntime.run(wasmInstance.instance);
      }).catch(error => {
        console.error(error);
        lastErrorMessage = String(error && error.message ? error.message : error);
        wasmLoading = false;
      });
    }
    async unlockAchievement(args9) {
      const trim = String(args9.KEY || "").trim();
      if (!trim) {
        return;
      }
      const string = String(args9.STYLE || "classic");
      try {
        const result = await callWasmEngine("unlockAchievement", {
          achievement_key: trim,
          debug: this.isEditor
        });
        if (result) {
          const result8 = typeof result === "string" ? JSON.parse(result) : result;
          if (result8.status === "ok" && result8.name) {
            this.showAchievement({
              TITLE: result8.name,
              DESC: "成就已解锁！",
              STYLE: string
            });
          }
        }
      } catch (value12) {
        console.error("[ShangCloud] unlockAchievement error:", value12);
      }
    }
    showAchievement(args10) {
      const string2 = String(args10.TITLE || "");
      const string3 = String(args10.DESC || "");
      const string4 = String(args10.STYLE || "classic");
      if (!document.getElementById("sc-ach-css")) {
        const element3 = document.createElement("style");
        element3.id = "sc-ach-css";
        element3.textContent = "\n@keyframes sc-slideR{0%{transform:translateX(120%);opacity:0}60%{transform:translateX(-6px);opacity:1}80%{transform:translateX(3px)}100%{transform:translateX(0)}}\n@keyframes sc-outR{to{transform:translateX(120%);opacity:0}}\n@keyframes sc-slideT{from{transform:translateY(-30px);opacity:0}to{transform:translateY(0);opacity:1}}\n@keyframes sc-outT{to{transform:translateY(-30px);opacity:0}}\n@keyframes sc-slideB{from{transform:translateY(100%)}to{transform:translateY(0)}}\n@keyframes sc-outB{to{transform:translateY(100%)}}\n@keyframes sc-rise{from{transform:translateY(30px);opacity:0}to{transform:translateY(0);opacity:1}}\n@keyframes sc-outDrop{to{transform:translateY(30px);opacity:0}}\n@keyframes sc-scaleIn{from{transform:scale(.3);opacity:0}to{transform:scale(1);opacity:1}}\n@keyframes sc-scaleOut{to{transform:scale(.8);opacity:0}}\n@keyframes sc-fadeIn{from{opacity:0}to{opacity:1}}\n@keyframes sc-fadeOut{to{opacity:0}}\n@keyframes sc-expandX{from{transform:scaleX(0)}to{transform:scaleX(1)}}\n@keyframes sc-collapseX{to{transform:scaleX(0)}}\n@keyframes sc-glitchIn{0%{clip-path:inset(0 100% 0 0);opacity:0}20%{clip-path:inset(0);opacity:1;transform:translate(5px,-3px)}40%{transform:translate(-3px,2px)}60%{transform:translate(2px,0)}100%{transform:none;clip-path:inset(0)}}\n@keyframes sc-glitchOut{0%{opacity:1}30%{transform:translate(5px,-2px)}60%{transform:translate(-3px,1px);opacity:.5}100%{opacity:0;transform:translate(10px,0)}}\n@keyframes sc-shine{from{left:-50%}to{left:150%}}\n@keyframes sc-bar{from{width:100%}to{width:0}}\n@keyframes sc-rainbowSpin{to{transform:rotate(360deg)}}\n@keyframes sc-darkText{0%{letter-spacing:12px;opacity:0}50%{opacity:1}100%{letter-spacing:4px;opacity:1}}\n@keyframes sc-blink{0%,100%{opacity:1}50%{opacity:0}}\n@keyframes sc-aurora{0%{background-position:0% 50%}50%{background-position:100% 50%}100%{background-position:0% 50%}}\n.sc-ach-ctr{position:fixed;z-index:999999;pointer-events:none;display:flex;flex-direction:column}\n.sc-ach-ctr>.sc-ach{margin-bottom:12px}\n.sc-ach-ctr-tr{top:20px;right:20px;align-items:flex-end}\n.sc-ach-ctr-tc{top:20px;left:50%;transform:translateX(-50%);align-items:center}\n.sc-ach-ctr-bl{bottom:80px;left:20px;align-items:flex-start}\n.sc-ach-ctr-br{bottom:20px;right:20px;align-items:flex-end}\n.sc-ach-ctr-bc{bottom:0;left:0;right:0;align-items:stretch}\n.sc-ach-overlay{position:fixed;inset:0;z-index:999999;display:flex;align-items:center;justify-content:center;pointer-events:none}\n.sc-ach{pointer-events:auto;box-sizing:border-box;font-family:-apple-system,BlinkMacSystemFont,\"Segoe UI\",Roboto,sans-serif}\n.sc-ach *{box-sizing:border-box}\n.sc-ach-toast{display:flex;align-items:center;gap:14px;padding:14px 20px;min-width:320px;max-width:420px;overflow:hidden;position:relative}\n.sc-ach-toast .sc-icon{flex-shrink:0;width:44px;height:44px;border-radius:50%;display:flex;align-items:center;justify-content:center}\n.sc-ach-toast .sc-icon svg{width:24px;height:24px}\n.sc-ach-toast .sc-body{flex:1;min-width:0}\n.sc-ach-toast .sc-label{font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:1.5px;margin-bottom:3px}\n.sc-ach-toast .sc-title{font-size:15px;font-weight:700;margin-bottom:2px;line-height:1.3;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.sc-ach-toast .sc-desc{font-size:12px;line-height:1.4;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.sc-ach-toast .sc-bar{position:absolute;bottom:0;left:0;height:3px}\n.sc-ach-classic{background:linear-gradient(135deg,#1a1a2e,#16213e);border:1px solid rgba(255,193,7,.4);border-radius:12px;box-shadow:0 8px 32px rgba(0,0,0,.4),0 0 20px rgba(255,193,7,.15);animation:sc-slideR .5s cubic-bezier(.34,1.56,.64,1) forwards}\n.sc-ach-classic.sc-ach-out{animation:sc-outR .4s ease-in forwards}\n.sc-ach-classic::after{content:\"\";position:absolute;top:0;left:-50%;width:30%;height:100%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.08),transparent);animation:sc-shine .8s ease-out .3s;pointer-events:none}\n.sc-ach-classic .sc-icon{width:48px;height:48px;background:linear-gradient(135deg,#ffc107,#ff9800);box-shadow:0 0 16px rgba(255,193,7,.4)}\n.sc-ach-classic .sc-icon svg{width:26px;height:26px;fill:#1a1a2e}\n.sc-ach-classic .sc-label{color:#ffc107}\n.sc-ach-classic .sc-title{color:#fff}\n.sc-ach-classic .sc-desc{color:rgba(255,255,255,.6)}\n.sc-ach-classic .sc-bar{background:linear-gradient(90deg,#ffc107,#ff9800);border-radius:0 0 12px 12px}\n.sc-ach-warning{background:#fff8e1;border:1px solid #f3d27a;border-radius:10px;box-shadow:0 6px 18px rgba(0,0,0,.12);animation:sc-slideR .35s ease-out forwards}\n.sc-ach-warning.sc-ach-out{animation:sc-outR .25s ease-in forwards}\n.sc-ach-warning .sc-icon{width:38px;height:38px;background:#f59e0b;border-radius:10px}\n.sc-ach-warning .sc-icon svg{width:21px;height:21px;fill:#fff}\n.sc-ach-warning .sc-label{color:#b45309;font-size:10px;letter-spacing:1px}\n.sc-ach-warning .sc-title{color:#5f370e;font-size:14px}\n.sc-ach-warning .sc-desc{color:#8a5a15}\n.sc-ach-warning .sc-bar{background:#f59e0b;height:2px;border-radius:0 0 10px 10px}\n.sc-ach-minimal{background:#fff;border-left:4px solid #5468ff;border-radius:8px;box-shadow:0 4px 20px rgba(0,0,0,.1);animation:sc-slideT .4s ease-out forwards}\n.sc-ach-minimal.sc-ach-out{animation:sc-fadeOut .3s ease-in forwards}\n.sc-ach-minimal .sc-icon{width:36px;height:36px;background:#5468ff;border-radius:8px}\n.sc-ach-minimal .sc-icon svg{width:20px;height:20px;fill:#fff}\n.sc-ach-minimal .sc-label{color:#5468ff;font-size:10px;letter-spacing:1px}\n.sc-ach-minimal .sc-title{font-size:14px;font-weight:600;color:#1a1a1a}\n.sc-ach-minimal .sc-desc{color:#666}\n.sc-ach-minimal .sc-bar{background:#5468ff;height:2px}\n.sc-ach-pixel{background:#111;border:3px solid #33ff33;border-radius:0;animation:sc-expandX .3s steps(6) forwards;transform-origin:left}\n.sc-ach-pixel.sc-ach-out{animation:sc-collapseX .3s steps(6) forwards;transform-origin:left}\n.sc-ach-pixel .sc-icon{width:40px;height:40px;border:2px solid #33ff33;border-radius:0}\n.sc-ach-pixel .sc-icon svg{fill:#33ff33}\n.sc-ach-pixel .sc-label{color:#33ff33;font-size:10px;font-weight:700;letter-spacing:2px;font-family:\"Courier New\",monospace}\n.sc-ach-pixel .sc-title{color:#33ff33;font-size:14px;font-family:\"Courier New\",monospace}\n.sc-ach-pixel .sc-desc{color:#22aa22;font-size:11px;font-family:\"Courier New\",monospace}\n.sc-ach-pixel .sc-bar{background:#33ff33}\n.sc-ach-pixel::after{content:\"_\";position:absolute;right:8px;bottom:6px;color:#33ff33;font-size:14px;animation:sc-blink 1s steps(1) infinite;font-family:\"Courier New\",monospace}\n.sc-ach-cyber{background:#0a0a1a;border-top:2px solid #ff2d95;border-bottom:2px solid #00f0ff;border-left:none;border-right:none;border-radius:0;animation:sc-glitchIn .5s ease-out forwards}\n.sc-ach-cyber.sc-ach-out{animation:sc-glitchOut .4s ease-in forwards}\n.sc-ach-cyber::before{content:\"\";position:absolute;inset:0;background:repeating-linear-gradient(0deg,transparent,transparent 2px,rgba(255,255,255,.03) 2px,rgba(255,255,255,.03) 4px);pointer-events:none}\n.sc-ach-cyber .sc-icon{border:2px solid #ff2d95;border-radius:4px;box-shadow:0 0 12px rgba(255,45,149,.4),inset 0 0 12px rgba(255,45,149,.1)}\n.sc-ach-cyber .sc-icon svg{fill:#00f0ff}\n.sc-ach-cyber .sc-label{color:#ff2d95;font-size:10px;font-weight:700;letter-spacing:3px;font-family:\"Courier New\",monospace}\n.sc-ach-cyber .sc-title{color:#00f0ff;text-shadow:0 0 8px rgba(0,240,255,.5)}\n.sc-ach-cyber .sc-desc{color:rgba(255,255,255,.5)}\n.sc-ach-cyber .sc-bar{background:linear-gradient(90deg,#ff2d95,#00f0ff);height:2px}\n.sc-ach-xbox{background:#1f1f1f;border-left:4px solid #107c10;border-radius:8px;box-shadow:0 4px 24px rgba(0,0,0,.5);animation:sc-rise .5s cubic-bezier(.34,1.56,.64,1) forwards}\n.sc-ach-xbox.sc-ach-out{animation:sc-outDrop .4s ease-in forwards}\n.sc-ach-xbox .sc-icon{background:#107c10}\n.sc-ach-xbox .sc-icon svg{fill:#fff}\n.sc-ach-xbox .sc-label{color:#107c10;font-size:10px;letter-spacing:1px}\n.sc-ach-xbox .sc-title{font-size:14px;color:#fff}\n.sc-ach-xbox .sc-desc{color:rgba(255,255,255,.5)}\n.sc-ach-xbox .sc-bar{background:#107c10;height:2px}\n.sc-ach-steam{background:#1b2838;border-radius:4px;padding:10px 14px;min-width:300px;max-width:380px;border-top:2px solid #66c0f4;box-shadow:0 4px 16px rgba(0,0,0,.5);animation:sc-rise .4s ease-out forwards;gap:12px}\n.sc-ach-steam.sc-ach-out{animation:sc-fadeOut .3s ease-in forwards}\n.sc-ach-steam .sc-icon{width:40px;height:40px;background:#2a475e;border-radius:4px}\n.sc-ach-steam .sc-icon svg{width:22px;height:22px;fill:#66c0f4}\n.sc-ach-steam .sc-label{color:#66c0f4;font-size:10px;letter-spacing:1px}\n.sc-ach-steam .sc-title{font-size:13px;font-weight:600;color:#c7d5e0}\n.sc-ach-steam .sc-desc{font-size:11px;color:#7a8b9a}\n.sc-ach-steam .sc-bar{background:#66c0f4;height:2px}\n.sc-ach-scroll{background:linear-gradient(180deg,#f5e6c8,#e8d5a8);border:2px solid #8b6914;border-radius:4px;box-shadow:0 6px 24px rgba(0,0,0,.3);animation:sc-slideT .5s ease-out forwards;font-family:Georgia,\"Times New Roman\",serif;padding:16px 20px}\n.sc-ach-scroll.sc-ach-out{animation:sc-outT .4s ease-in forwards}\n.sc-ach-scroll::before,.sc-ach-scroll::after{content:\"\";position:absolute;left:12px;right:12px;height:1px;background:linear-gradient(90deg,transparent,#8b6914,transparent)}\n.sc-ach-scroll::before{top:6px}\n.sc-ach-scroll::after{bottom:6px}\n.sc-ach-scroll .sc-icon{border:2px solid #8b6914;background:rgba(139,105,20,.1)}\n.sc-ach-scroll .sc-icon svg{fill:#8b6914}\n.sc-ach-scroll .sc-label{color:#8b6914;font-weight:700;letter-spacing:2px}\n.sc-ach-scroll .sc-title{font-size:16px;color:#3e2a05;font-style:italic}\n.sc-ach-scroll .sc-desc{color:#6b5630}\n.sc-ach-scroll .sc-bar{background:#8b6914;height:2px}\n.sc-ach-glass{background:rgba(255,255,255,.12);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);border:1px solid rgba(255,255,255,.2);border-radius:16px;box-shadow:0 8px 32px rgba(0,0,0,.2);animation:sc-slideR .5s cubic-bezier(.34,1.56,.64,1) forwards}\n.sc-ach-glass.sc-ach-out{animation:sc-outR .4s ease-in forwards}\n.sc-ach-glass .sc-icon{background:rgba(255,255,255,.15);border-radius:12px;border:1px solid rgba(255,255,255,.2)}\n.sc-ach-glass .sc-icon svg{fill:rgba(255,255,255,.9)}\n.sc-ach-glass .sc-label{color:rgba(255,255,255,.7)}\n.sc-ach-glass .sc-title{color:#fff}\n.sc-ach-glass .sc-desc{color:rgba(255,255,255,.5)}\n.sc-ach-glass .sc-bar{background:rgba(255,255,255,.4);height:2px;border-radius:0 0 16px 16px}\n.sc-ach-retro{background:linear-gradient(135deg,#1a0533,#2d1b69);border:2px solid #ff6ec7;border-radius:0;box-shadow:0 0 20px rgba(255,110,199,.3),0 0 40px rgba(255,110,199,.1);animation:sc-slideR .5s cubic-bezier(.34,1.56,.64,1) forwards}\n.sc-ach-retro.sc-ach-out{animation:sc-outR .4s ease-in forwards}\n.sc-ach-retro::before{content:\"\";position:absolute;inset:0;background:repeating-linear-gradient(0deg,transparent 0,transparent 2px,rgba(255,110,199,.05) 2px,rgba(255,110,199,.05) 4px);pointer-events:none}\n.sc-ach-retro .sc-icon{background:linear-gradient(135deg,#ff6ec7,#7b68ee);box-shadow:0 0 16px rgba(255,110,199,.5)}\n.sc-ach-retro .sc-icon svg{fill:#1a0533}\n.sc-ach-retro .sc-label{color:#ff6ec7;font-size:10px;font-weight:700;letter-spacing:3px}\n.sc-ach-retro .sc-title{color:#7b68ee;text-shadow:0 0 10px rgba(123,104,238,.5)}\n.sc-ach-retro .sc-desc{color:rgba(255,255,255,.5)}\n.sc-ach-retro .sc-bar{background:linear-gradient(90deg,#ff6ec7,#7b68ee)}\n.sc-ach-amethyst{background:linear-gradient(135deg,#1a0a2e,#2d1b69);border:1px solid rgba(155,89,182,.4);border-radius:12px;box-shadow:0 8px 32px rgba(0,0,0,.4),0 0 20px rgba(155,89,182,.15);animation:sc-slideR .5s cubic-bezier(.34,1.56,.64,1) forwards}\n.sc-ach-amethyst.sc-ach-out{animation:sc-outR .4s ease-in forwards}\n.sc-ach-amethyst::after{content:\"\";position:absolute;top:0;left:-50%;width:30%;height:100%;background:linear-gradient(90deg,transparent,rgba(155,89,182,.1),transparent);animation:sc-shine .8s ease-out .3s;pointer-events:none}\n.sc-ach-amethyst .sc-icon{width:48px;height:48px;background:linear-gradient(135deg,#9b59b6,#8e44ad);box-shadow:0 0 16px rgba(155,89,182,.4)}\n.sc-ach-amethyst .sc-icon svg{width:26px;height:26px;fill:#1a0a2e}\n.sc-ach-amethyst .sc-label{color:#bb8fce}\n.sc-ach-amethyst .sc-title{color:#e8daef}\n.sc-ach-amethyst .sc-desc{color:rgba(232,218,239,.5)}\n.sc-ach-amethyst .sc-bar{background:linear-gradient(90deg,#9b59b6,#8e44ad);border-radius:0 0 12px 12px}\n.sc-ach-aurora{background:linear-gradient(135deg,#0a2e1a,#1a3a4e,#2d1b69,#0a2e1a);background-size:300% 300%;border:1px solid rgba(100,255,200,.2);border-radius:12px;box-shadow:0 8px 32px rgba(0,0,0,.4),0 0 20px rgba(100,255,200,.1);animation:sc-slideR .5s cubic-bezier(.34,1.56,.64,1) forwards,sc-aurora 4s ease infinite}\n.sc-ach-aurora.sc-ach-out{animation:sc-outR .4s ease-in forwards}\n.sc-ach-aurora .sc-icon{background:rgba(100,255,200,.15);border:1px solid rgba(100,255,200,.3)}\n.sc-ach-aurora .sc-icon svg{fill:rgba(100,255,200,.9)}\n.sc-ach-aurora .sc-label{color:rgba(100,255,200,.7)}\n.sc-ach-aurora .sc-title{color:#e0fff0}\n.sc-ach-aurora .sc-desc{color:rgba(224,255,240,.5)}\n.sc-ach-aurora .sc-bar{background:linear-gradient(90deg,#64ffc8,#6ec8ff,#9b6eff);border-radius:0 0 12px 12px}\n.sc-ach-candy{background:linear-gradient(135deg,#fff0f5,#f0f8ff);border:2px solid #ffb6c1;border-radius:20px;box-shadow:0 6px 24px rgba(255,182,193,.3);animation:sc-slideR .5s cubic-bezier(.34,1.56,.64,1) forwards}\n.sc-ach-candy.sc-ach-out{animation:sc-outR .4s ease-in forwards}\n.sc-ach-candy .sc-icon{width:48px;height:48px;background:linear-gradient(135deg,#ff9a9e,#fecfef)}\n.sc-ach-candy .sc-icon svg{width:26px;height:26px;fill:#fff}\n.sc-ach-candy .sc-label{color:#ff69b4;font-weight:700;letter-spacing:1px}\n.sc-ach-candy .sc-title{color:#d63384}\n.sc-ach-candy .sc-desc{color:#e085ab}\n.sc-ach-candy .sc-bar{background:linear-gradient(90deg,#ff9a9e,#fecfef);border-radius:0 0 20px 20px}\n.sc-ach-ocean{background:linear-gradient(135deg,#0a1628,#0d3b66,#1a6b8a);border:1px solid rgba(0,180,255,.3);border-radius:12px;box-shadow:0 8px 32px rgba(0,0,0,.4),0 0 20px rgba(0,180,255,.15);animation:sc-slideR .5s cubic-bezier(.34,1.56,.64,1) forwards}\n.sc-ach-ocean.sc-ach-out{animation:sc-outR .4s ease-in forwards}\n.sc-ach-ocean .sc-icon{background:linear-gradient(135deg,#0099cc,#00ccff);box-shadow:0 0 16px rgba(0,180,255,.4)}\n.sc-ach-ocean .sc-icon svg{fill:#0a1628}\n.sc-ach-ocean .sc-label{color:#00ccff}\n.sc-ach-ocean .sc-title{color:#e0f7ff}\n.sc-ach-ocean .sc-desc{color:rgba(224,247,255,.5)}\n.sc-ach-ocean .sc-bar{background:linear-gradient(90deg,#0099cc,#00ccff);border-radius:0 0 12px 12px}\n.sc-ach-fire{background:linear-gradient(135deg,#1a0a00,#2d1200);border:1px solid rgba(255,100,0,.4);border-radius:12px;box-shadow:0 8px 32px rgba(0,0,0,.4),0 0 20px rgba(255,100,0,.2),0 0 40px rgba(255,50,0,.1);animation:sc-slideR .5s cubic-bezier(.34,1.56,.64,1) forwards}\n.sc-ach-fire.sc-ach-out{animation:sc-outR .4s ease-in forwards}\n.sc-ach-fire .sc-icon{background:linear-gradient(135deg,#ff6600,#ff3300);box-shadow:0 0 16px rgba(255,100,0,.5)}\n.sc-ach-fire .sc-icon svg{fill:#1a0a00}\n.sc-ach-fire .sc-label{color:#ff8800}\n.sc-ach-fire .sc-title{color:#ffcc66;text-shadow:0 0 8px rgba(255,150,0,.4)}\n.sc-ach-fire .sc-desc{color:rgba(255,200,150,.5)}\n.sc-ach-fire .sc-bar{background:linear-gradient(90deg,#ff3300,#ff8800,#ffcc00);border-radius:0 0 12px 12px}\n.sc-ach-sakura{background:linear-gradient(135deg,#fff5f8,#ffe8ef);border:1px solid rgba(255,150,180,.4);border-radius:16px;box-shadow:0 6px 24px rgba(255,150,180,.2);animation:sc-slideT .5s ease-out forwards}\n.sc-ach-sakura.sc-ach-out{animation:sc-outT .4s ease-in forwards}\n.sc-ach-sakura .sc-icon{background:linear-gradient(135deg,#ffb7c5,#ff8fa3);box-shadow:0 0 12px rgba(255,143,163,.3)}\n.sc-ach-sakura .sc-icon svg{fill:#fff}\n.sc-ach-sakura .sc-label{color:#e05a7a;font-size:10px;letter-spacing:2px}\n.sc-ach-sakura .sc-title{color:#cc3366}\n.sc-ach-sakura .sc-desc{color:#e08a9e}\n.sc-ach-sakura .sc-bar{background:linear-gradient(90deg,#ffb7c5,#ff8fa3);border-radius:0 0 16px 16px;height:2px}\n.sc-ach-neon{background:#000;border:2px solid #39ff14;border-radius:0;box-shadow:0 0 10px rgba(57,255,20,.3),0 0 30px rgba(57,255,20,.1),inset 0 0 10px rgba(57,255,20,.05);animation:sc-slideR .5s cubic-bezier(.34,1.56,.64,1) forwards}\n.sc-ach-neon.sc-ach-out{animation:sc-outR .4s ease-in forwards}\n.sc-ach-neon .sc-icon{border:2px solid #39ff14;box-shadow:0 0 12px rgba(57,255,20,.3)}\n.sc-ach-neon .sc-icon svg{fill:#39ff14}\n.sc-ach-neon .sc-label{color:#39ff14;text-shadow:0 0 8px rgba(57,255,20,.5);font-family:\"Courier New\",monospace;letter-spacing:3px}\n.sc-ach-neon .sc-title{color:#fff;text-shadow:0 0 10px rgba(57,255,20,.6)}\n.sc-ach-neon .sc-desc{color:rgba(57,255,20,.5)}\n.sc-ach-neon .sc-bar{background:#39ff14;box-shadow:0 0 8px rgba(57,255,20,.5)}\n.sc-ach-matrix{background:rgba(0,10,0,.95);border:1px solid rgba(0,200,0,.3);border-radius:4px;box-shadow:0 4px 20px rgba(0,0,0,.5);animation:sc-glitchIn .5s ease-out forwards;font-family:\"Courier New\",monospace}\n.sc-ach-matrix.sc-ach-out{animation:sc-glitchOut .4s ease-in forwards}\n.sc-ach-matrix::before{content:\"\";position:absolute;inset:0;background:repeating-linear-gradient(0deg,transparent,transparent 2px,rgba(0,200,0,.03) 2px,rgba(0,200,0,.03) 4px);pointer-events:none}\n.sc-ach-matrix .sc-icon{border:1px solid rgba(0,200,0,.4);border-radius:4px;background:rgba(0,200,0,.05)}\n.sc-ach-matrix .sc-icon svg{fill:#00c800}\n.sc-ach-matrix .sc-label{color:#00c800;font-size:10px;letter-spacing:2px}\n.sc-ach-matrix .sc-title{color:#00ff00;text-shadow:0 0 6px rgba(0,255,0,.4)}\n.sc-ach-matrix .sc-desc{color:rgba(0,200,0,.6)}\n.sc-ach-matrix .sc-bar{background:#00c800;height:2px}\n.sc-ach-sunset{background:linear-gradient(135deg,#2d1b4e,#6b2fa0,#ff6b35);border:1px solid rgba(255,107,53,.3);border-radius:12px;box-shadow:0 8px 32px rgba(0,0,0,.4),0 0 20px rgba(255,107,53,.15);animation:sc-slideR .5s cubic-bezier(.34,1.56,.64,1) forwards}\n.sc-ach-sunset.sc-ach-out{animation:sc-outR .4s ease-in forwards}\n.sc-ach-sunset .sc-icon{background:linear-gradient(135deg,#ff6b35,#ff8c42);box-shadow:0 0 16px rgba(255,107,53,.4)}\n.sc-ach-sunset .sc-icon svg{fill:#2d1b4e}\n.sc-ach-sunset .sc-label{color:#ff8c42}\n.sc-ach-sunset .sc-title{color:#ffd4b8}\n.sc-ach-sunset .sc-desc{color:rgba(255,212,184,.5)}\n.sc-ach-sunset .sc-bar{background:linear-gradient(90deg,#ff6b35,#ff8c42,#ffd166);border-radius:0 0 12px 12px}\n.sc-ach-ice{background:linear-gradient(135deg,#e8f4f8,#d1ecf5,#b8e0f0);border:1px solid rgba(100,180,220,.4);border-radius:12px;box-shadow:0 6px 24px rgba(100,180,220,.2);animation:sc-slideT .5s ease-out forwards}\n.sc-ach-ice.sc-ach-out{animation:sc-outT .4s ease-in forwards}\n.sc-ach-ice::after{content:\"\";position:absolute;top:0;left:-50%;width:30%;height:100%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.5),transparent);animation:sc-shine .8s ease-out .3s;pointer-events:none}\n.sc-ach-ice .sc-icon{background:linear-gradient(135deg,#64b4dc,#89cff0);box-shadow:0 0 12px rgba(100,180,220,.3)}\n.sc-ach-ice .sc-icon svg{fill:#fff}\n.sc-ach-ice .sc-label{color:#3a8ab5;font-size:10px}\n.sc-ach-ice .sc-title{color:#1a5276}\n.sc-ach-ice .sc-desc{color:#5b9fc4}\n.sc-ach-ice .sc-bar{background:linear-gradient(90deg,#64b4dc,#89cff0);border-radius:0 0 12px 12px;height:2px}\n.sc-ach-gold{background:linear-gradient(135deg,#1a1400,#2a2000,#1a1400);border:2px solid #d4af37;border-radius:12px;box-shadow:0 8px 32px rgba(0,0,0,.5),0 0 20px rgba(212,175,55,.2);animation:sc-slideR .5s cubic-bezier(.34,1.56,.64,1) forwards}\n.sc-ach-gold.sc-ach-out{animation:sc-outR .4s ease-in forwards}\n.sc-ach-gold::after{content:\"\";position:absolute;top:0;left:-50%;width:30%;height:100%;background:linear-gradient(90deg,transparent,rgba(212,175,55,.15),transparent);animation:sc-shine .8s ease-out .3s;pointer-events:none}\n.sc-ach-gold .sc-icon{background:linear-gradient(135deg,#d4af37,#f5d061);box-shadow:0 0 16px rgba(212,175,55,.4)}\n.sc-ach-gold .sc-icon svg{fill:#1a1400}\n.sc-ach-gold .sc-label{color:#d4af37;letter-spacing:2px}\n.sc-ach-gold .sc-title{color:#f5d061;text-shadow:0 0 8px rgba(212,175,55,.3)}\n.sc-ach-gold .sc-desc{color:rgba(212,175,55,.5)}\n.sc-ach-gold .sc-bar{background:linear-gradient(90deg,#d4af37,#f5d061);border-radius:0 0 12px 12px}\n.sc-ach-comic{background:#fff;border:3px solid #222;border-radius:4px;box-shadow:5px 5px 0 #222;animation:sc-scaleIn .4s cubic-bezier(.34,1.56,.64,1) forwards}\n.sc-ach-comic.sc-ach-out{animation:sc-scaleOut .3s ease-in forwards}\n.sc-ach-comic .sc-icon{background:#ff4444;border:2px solid #222}\n.sc-ach-comic .sc-icon svg{fill:#fff}\n.sc-ach-comic .sc-label{color:#ff4444;font-size:11px;font-weight:900;letter-spacing:1px}\n.sc-ach-comic .sc-title{color:#222;font-size:16px;font-weight:900}\n.sc-ach-comic .sc-desc{color:#555}\n.sc-ach-comic .sc-bar{background:#ff4444;height:3px}\n.sc-ach-terminal{background:#1a1200;border:1px solid rgba(255,176,0,.3);border-radius:0;box-shadow:0 4px 20px rgba(0,0,0,.5);animation:sc-expandX .3s steps(6) forwards;transform-origin:left;font-family:\"Courier New\",monospace}\n.sc-ach-terminal.sc-ach-out{animation:sc-collapseX .3s steps(6) forwards;transform-origin:left}\n.sc-ach-terminal::before{content:\"\";position:absolute;inset:0;background:repeating-linear-gradient(0deg,transparent,transparent 2px,rgba(255,176,0,.03) 2px,rgba(255,176,0,.03) 4px);pointer-events:none}\n.sc-ach-terminal .sc-icon{border:1px solid rgba(255,176,0,.4);border-radius:0;background:rgba(255,176,0,.05)}\n.sc-ach-terminal .sc-icon svg{fill:#ffb000}\n.sc-ach-terminal .sc-label{color:#ffb000;font-size:10px;letter-spacing:2px}\n.sc-ach-terminal .sc-title{color:#ffcc33;text-shadow:0 0 6px rgba(255,204,51,.3)}\n.sc-ach-terminal .sc-desc{color:rgba(255,176,0,.5)}\n.sc-ach-terminal .sc-bar{background:#ffb000;height:2px}\n.sc-ach-terminal::after{content:\">\";position:absolute;right:8px;bottom:6px;color:#ffb000;font-size:14px;animation:sc-blink 1s steps(1) infinite}\n.sc-ach-zen{background:#faf8f5;border:none;border-radius:2px;box-shadow:0 2px 12px rgba(0,0,0,.08);animation:sc-fadeIn .6s ease-out forwards;border-bottom:2px solid #c8b89a}\n.sc-ach-zen.sc-ach-out{animation:sc-fadeOut .4s ease-in forwards}\n.sc-ach-zen .sc-icon{background:none;border:1px solid #c8b89a;border-radius:2px}\n.sc-ach-zen .sc-icon svg{fill:#8b7355}\n.sc-ach-zen .sc-label{color:#8b7355;font-size:10px;letter-spacing:3px;font-weight:400}\n.sc-ach-zen .sc-title{color:#3e3028;font-size:15px;font-weight:500}\n.sc-ach-zen .sc-desc{color:#8b7355}\n.sc-ach-zen .sc-bar{background:#c8b89a;height:1px}\n.sc-ach-notification{background:rgba(245,245,247,.95);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);border:1px solid rgba(0,0,0,.08);border-radius:16px;box-shadow:0 4px 24px rgba(0,0,0,.12);animation:sc-slideT .4s cubic-bezier(.34,1.56,.64,1) forwards}\n.sc-ach-notification.sc-ach-out{animation:sc-outT .3s ease-in forwards}\n.sc-ach-notification .sc-icon{background:linear-gradient(135deg,#007aff,#5856d6);border-radius:10px;width:40px;height:40px}\n.sc-ach-notification .sc-icon svg{fill:#fff;width:22px;height:22px}\n.sc-ach-notification .sc-label{color:#007aff;font-size:10px;letter-spacing:.5px;font-weight:600}\n.sc-ach-notification .sc-title{color:#1c1c1e;font-size:14px;font-weight:600}\n.sc-ach-notification .sc-desc{color:#8e8e93;font-size:12px}\n.sc-ach-notification .sc-bar{background:linear-gradient(90deg,#007aff,#5856d6);height:2px;border-radius:0 0 16px 16px}\n.sc-ach-emerald{background:linear-gradient(135deg,#0a2e1a,#0d4a2e);border:1px solid rgba(80,200,120,.4);border-radius:12px;box-shadow:0 8px 32px rgba(0,0,0,.4),0 0 20px rgba(80,200,120,.15);animation:sc-slideR .5s cubic-bezier(.34,1.56,.64,1) forwards}\n.sc-ach-emerald.sc-ach-out{animation:sc-outR .4s ease-in forwards}\n.sc-ach-emerald::after{content:\"\";position:absolute;top:0;left:-50%;width:30%;height:100%;background:linear-gradient(90deg,transparent,rgba(80,200,120,.1),transparent);animation:sc-shine .8s ease-out .3s;pointer-events:none}\n.sc-ach-emerald .sc-icon{background:linear-gradient(135deg,#50c878,#2e8b57);box-shadow:0 0 16px rgba(80,200,120,.4)}\n.sc-ach-emerald .sc-icon svg{fill:#0a2e1a}\n.sc-ach-emerald .sc-label{color:#50c878}\n.sc-ach-emerald .sc-title{color:#a8e6c3}\n.sc-ach-emerald .sc-desc{color:rgba(168,230,195,.5)}\n.sc-ach-emerald .sc-bar{background:linear-gradient(90deg,#50c878,#2e8b57);border-radius:0 0 12px 12px}\n.sc-ach-bloodmoon{background:linear-gradient(135deg,#1a0000,#2d0a0a);border:1px solid rgba(180,0,0,.4);border-radius:12px;box-shadow:0 8px 32px rgba(0,0,0,.5),0 0 20px rgba(180,0,0,.2);animation:sc-slideR .5s cubic-bezier(.34,1.56,.64,1) forwards}\n.sc-ach-bloodmoon.sc-ach-out{animation:sc-outR .4s ease-in forwards}\n.sc-ach-bloodmoon .sc-icon{background:linear-gradient(135deg,#b40000,#8b0000);box-shadow:0 0 16px rgba(180,0,0,.5)}\n.sc-ach-bloodmoon .sc-icon svg{fill:#ffcccc}\n.sc-ach-bloodmoon .sc-label{color:#cc3333;font-weight:700;letter-spacing:2px}\n.sc-ach-bloodmoon .sc-title{color:#ff6666;text-shadow:0 0 8px rgba(255,50,50,.4)}\n.sc-ach-bloodmoon .sc-desc{color:rgba(255,150,150,.5)}\n.sc-ach-bloodmoon .sc-bar{background:linear-gradient(90deg,#b40000,#ff3333);border-radius:0 0 12px 12px}\n\n.sc-ach-center{position:relative;display:flex;flex-direction:column;align-items:center}\n.sc-ach-center .sc-center-bg{position:fixed;inset:0;background:rgba(0,0,0,.5);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);animation:sc-fadeIn .3s forwards;z-index:0}\n.sc-ach-center .sc-center-card{position:relative;z-index:1;background:#fff;border-radius:20px;padding:40px 48px;text-align:center;box-shadow:0 20px 60px rgba(0,0,0,.3);animation:sc-scaleIn .4s cubic-bezier(.34,1.56,.64,1) forwards;min-width:300px;max-width:440px}\n.sc-ach-center.sc-ach-out .sc-center-bg{animation:sc-fadeOut .3s forwards}\n.sc-ach-center.sc-ach-out .sc-center-card{animation:sc-scaleOut .3s ease-in forwards}\n.sc-ach-center .sc-icon{width:64px;height:64px;background:linear-gradient(135deg,#ffc107,#ff9800);border-radius:50%;display:flex;align-items:center;justify-content:center;margin:0 auto 16px;box-shadow:0 4px 20px rgba(255,193,7,.4)}\n.sc-ach-center .sc-icon svg{width:34px;height:34px;fill:#fff}\n.sc-ach-center .sc-label{font-size:12px;font-weight:600;color:#ff9800;text-transform:uppercase;letter-spacing:2px;margin-bottom:8px}\n.sc-ach-center .sc-title{font-size:22px;font-weight:700;color:#1a1a1a;margin-bottom:6px;line-height:1.3;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:340px}\n.sc-ach-center .sc-desc{font-size:14px;color:#666;line-height:1.5;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:340px}\n.sc-ach-banner{background:linear-gradient(135deg,#1a1a2e,#16213e);padding:16px 24px;overflow:hidden;position:relative;animation:sc-slideB .4s ease-out forwards;border-top:3px solid #ffc107}\n.sc-ach-banner.sc-ach-out{animation:sc-outB .4s ease-in forwards}\n.sc-ach-banner .sc-banner-inner{display:flex;align-items:center;justify-content:center;gap:12px}\n.sc-ach-banner .sc-icon{flex-shrink:0;width:36px;height:36px;background:linear-gradient(135deg,#ffc107,#ff9800);border-radius:50%;display:flex;align-items:center;justify-content:center}\n.sc-ach-banner .sc-icon svg{width:20px;height:20px;fill:#1a1a2e}\n.sc-ach-banner .sc-label{font-size:11px;font-weight:600;color:#ffc107;text-transform:uppercase;letter-spacing:1.5px}\n.sc-ach-banner .sc-title{font-size:15px;font-weight:700;color:#fff}\n.sc-ach-banner .sc-sep{color:rgba(255,255,255,.3);font-size:18px}\n.sc-ach-banner .sc-desc{font-size:13px;color:rgba(255,255,255,.6)}\n.sc-ach-banner .sc-bar{position:absolute;bottom:0;left:0;height:3px;background:linear-gradient(90deg,#ffc107,#ff9800)}\n.sc-ach-rainbow{position:relative;padding:3px;border-radius:14px;overflow:hidden;animation:sc-slideR .5s cubic-bezier(.34,1.56,.64,1) forwards;min-width:320px;max-width:420px}\n.sc-ach-rainbow.sc-ach-out{animation:sc-outR .4s ease-in forwards}\n.sc-ach-rainbow .sc-rainbow-border{position:absolute;inset:-50%;background:conic-gradient(from 0deg,#ff0000,#ff8800,#ffff00,#00ff00,#0088ff,#8800ff,#ff0088,#ff0000);animation:sc-rainbowSpin 2s linear infinite}\n.sc-ach-rainbow .sc-rainbow-inner{position:relative;display:flex;align-items:center;gap:14px;background:#1a1a2e;border-radius:11px;padding:14px 20px}\n.sc-ach-rainbow .sc-icon{flex-shrink:0;width:44px;height:44px;background:rgba(255,255,255,.1);border-radius:50%;display:flex;align-items:center;justify-content:center}\n.sc-ach-rainbow .sc-icon svg{width:24px;height:24px;fill:#fff}\n.sc-ach-rainbow .sc-body{flex:1;min-width:0}\n.sc-ach-rainbow .sc-label{font-size:11px;font-weight:600;color:rgba(255,255,255,.7);text-transform:uppercase;letter-spacing:1.5px;margin-bottom:3px}\n.sc-ach-rainbow .sc-title{font-size:15px;font-weight:700;color:#fff;margin-bottom:2px;line-height:1.3;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.sc-ach-rainbow .sc-desc{font-size:12px;color:rgba(255,255,255,.5);line-height:1.4;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.sc-ach-rainbow .sc-bar{position:absolute;bottom:0;left:0;right:0;height:3px;background:linear-gradient(90deg,#ff0000,#ff8800,#ffff00,#00ff00,#0088ff);z-index:1;border-radius:0 0 14px 14px}\n.sc-ach-dark{position:fixed;inset:0;display:flex;align-items:center;justify-content:center}\n.sc-ach-dark .sc-dark-bg{position:absolute;inset:0;background:rgba(0,0,0,.75);animation:sc-fadeIn .5s forwards}\n.sc-ach-dark .sc-dark-content{position:relative;text-align:center;padding:40px}\n.sc-ach-dark .sc-dark-label{font-size:13px;color:rgba(212,175,55,.7);text-transform:uppercase;letter-spacing:6px;margin-bottom:12px;animation:sc-fadeIn .8s .2s both;font-family:Georgia,\"Times New Roman\",serif}\n.sc-ach-dark .sc-dark-title{font-size:36px;color:#d4af37;margin-bottom:10px;animation:sc-darkText 1s .3s both;font-family:Georgia,\"Times New Roman\",serif;text-shadow:0 0 30px rgba(212,175,55,.3)}\n.sc-ach-dark .sc-dark-desc{font-size:14px;color:rgba(212,175,55,.5);animation:sc-fadeIn 1s .6s both;font-family:Georgia,\"Times New Roman\",serif;letter-spacing:1px}\n.sc-ach-dark.sc-ach-out .sc-dark-bg,.sc-ach-dark.sc-ach-out .sc-dark-content{animation:sc-fadeOut .5s forwards}\n            ";
        document.head.appendChild(element3);
      }
      const options = {
        warning: {
          icon: "warning",
          label: "警告提示",
          pos: "tr",
          dur: 5000
        },
        classic: {
          icon: "star",
          label: "Achievement Unlocked",
          pos: "tr",
          dur: 4000
        },
        minimal: {
          icon: "check",
          label: "成就达成",
          pos: "tr",
          dur: 4000
        },
        pixel: {
          icon: "star",
          label: "★ ACHIEVEMENT ★",
          pos: "tr",
          dur: 4000
        },
        cyber: {
          icon: "bolt",
          label: "// UNLOCKED",
          pos: "tr",
          dur: 4000
        },
        center: {
          icon: "trophy",
          label: "成就解锁",
          pos: "c",
          dur: 3500
        },
        banner: {
          icon: "star",
          label: "成就达成",
          pos: "bc",
          dur: 4000
        },
        xbox: {
          icon: "shield",
          label: "Achievement Unlocked",
          pos: "bl",
          dur: 5000
        },
        steam: {
          icon: "star",
          label: "Achievement Unlocked!",
          pos: "br",
          dur: 4000
        },
        scroll: {
          icon: "shield",
          label: "— 成就解锁 —",
          pos: "tc",
          dur: 5000
        },
        rainbow: {
          icon: "star",
          label: "Achievement Unlocked",
          pos: "tr",
          dur: 4000
        },
        glass: {
          icon: "star",
          label: "成就达成",
          pos: "tr",
          dur: 4000
        },
        dark: {
          icon: null,
          label: "ACHIEVEMENT UNLOCKED",
          pos: "c",
          dur: 3500
        },
        retro: {
          icon: "star",
          label: "ACHIEVEMENT GET!",
          pos: "tr",
          dur: 4000
        },
        amethyst: {
          icon: "star",
          label: "成就达成",
          pos: "tr",
          dur: 4000
        },
        aurora: {
          icon: "star",
          label: "Achievement Unlocked",
          pos: "tr",
          dur: 4500
        },
        candy: {
          icon: "star",
          label: "成就达成 ♪",
          pos: "tr",
          dur: 4000
        },
        ocean: {
          icon: "star",
          label: "Achievement Unlocked",
          pos: "tr",
          dur: 4000
        },
        fire: {
          icon: "bolt",
          label: "ACHIEVEMENT FORGED",
          pos: "tr",
          dur: 4000
        },
        sakura: {
          icon: "star",
          label: "成就达成",
          pos: "tc",
          dur: 4000
        },
        neon: {
          icon: "bolt",
          label: ">> UNLOCKED <<",
          pos: "tr",
          dur: 4000
        },
        matrix: {
          icon: "bolt",
          label: "// DECODED",
          pos: "tr",
          dur: 4000
        },
        sunset: {
          icon: "star",
          label: "Achievement Unlocked",
          pos: "tr",
          dur: 4000
        },
        ice: {
          icon: "shield",
          label: "成就达成",
          pos: "tr",
          dur: 4000
        },
        gold: {
          icon: "trophy",
          label: "ACHIEVEMENT UNLOCKED",
          pos: "tr",
          dur: 4500
        },
        comic: {
          icon: "star",
          label: "POW!",
          pos: "tr",
          dur: 4000
        },
        terminal: {
          icon: "bolt",
          label: "> EXECUTED",
          pos: "bl",
          dur: 4000
        },
        zen: {
          icon: "check",
          label: "成就",
          pos: "tc",
          dur: 5000
        },
        notification: {
          icon: "check",
          label: "成就达成",
          pos: "tr",
          dur: 4000
        },
        emerald: {
          icon: "shield",
          label: "Achievement Unlocked",
          pos: "tr",
          dur: 4000
        },
        bloodmoon: {
          icon: "star",
          label: "UNLEASHED",
          pos: "tr",
          dur: 4500
        }
      };
      const result9 = options[string4] || options.classic;
      const options2 = {
        star: "<svg viewBox=\"0 0 24 24\"><path d=\"M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z\"/></svg>",
        check: "<svg viewBox=\"0 0 24 24\"><path d=\"M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z\"/></svg>",
        trophy: "<svg viewBox=\"0 0 24 24\"><path d=\"M19 5h-2V3H7v2H5c-1.1 0-2 .9-2 2v1c0 2.55 1.92 4.63 4.39 4.94.63 1.5 1.98 2.63 3.61 2.96V19H7v2h10v-2h-4v-3.1c1.63-.33 2.98-1.46 3.61-2.96C19.08 12.63 21 10.55 21 8V7c0-1.1-.9-2-2-2zM5 8V7h2v3.82C5.84 10.4 5 9.3 5 8zm14 0c0 1.3-.84 2.4-2 2.82V7h2v1z\"/></svg>",
        bolt: "<svg viewBox=\"0 0 24 24\"><path d=\"M7 2v11h3v9l7-12h-4l4-8z\"/></svg>",
        warning: "<svg viewBox=\"0 0 24 24\"><path d=\"M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z\"/></svg>",
        shield: "<svg viewBox=\"0 0 24 24\"><path d=\"M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm0 10.99h7c-.53 4.12-3.28 7.79-7 8.94V12H5V6.3l7-3.11v8.8z\"/></svg>"
      };
      let value13;
      if (result9.pos === "c") {
        value13 = document.querySelector(".sc-ach-overlay");
        if (!value13) {
          value13 = document.createElement("div");
          value13.className = "sc-ach-overlay";
          document.body.appendChild(value13);
        }
      } else {
        const result11 = "sc-ach-ctr-" + result9.pos;
        value13 = document.querySelector("." + result11);
        if (!value13) {
          value13 = document.createElement("div");
          value13.className = "sc-ach-ctr " + result11;
          document.body.appendChild(value13);
        }
      }
      const element = document.createElement("div");
      const result10 = result9.icon ? options2[result9.icon] : "";
      if (string4 === "dark") {
        element.className = "sc-ach sc-ach-dark";
        element.innerHTML = "<div class=\"sc-dark-bg\"></div><div class=\"sc-dark-content\"><div class=\"sc-dark-label\">" + result9.label + "</div><div class=\"sc-dark-title\"></div><div class=\"sc-dark-desc\"></div></div>";
        element.querySelector(".sc-dark-title").textContent = string2;
        element.querySelector(".sc-dark-desc").textContent = string3;
      } else if (string4 === "banner") {
        element.className = "sc-ach sc-ach-banner";
        element.innerHTML = "<div class=\"sc-banner-inner\"><div class=\"sc-icon\">" + result10 + "</div><div class=\"sc-label\">" + result9.label + "</div><div class=\"sc-title\"></div><span class=\"sc-sep\">&middot;</span><div class=\"sc-desc\"></div></div><div class=\"sc-bar\"></div>";
        element.querySelector(".sc-title").textContent = string2;
        element.querySelector(".sc-desc").textContent = string3;
      } else if (string4 === "center") {
        element.className = "sc-ach sc-ach-center";
        element.innerHTML = "<div class=\"sc-center-bg\"></div><div class=\"sc-center-card\"><div class=\"sc-icon\">" + result10 + "</div><div class=\"sc-label\">" + result9.label + "</div><div class=\"sc-title\"></div><div class=\"sc-desc\"></div></div>";
        element.querySelector(".sc-title").textContent = string2;
        element.querySelector(".sc-desc").textContent = string3;
      } else if (string4 === "rainbow") {
        element.className = "sc-ach sc-ach-rainbow";
        element.innerHTML = "<div class=\"sc-rainbow-border\"></div><div class=\"sc-rainbow-inner\"><div class=\"sc-icon\">" + result10 + "</div><div class=\"sc-body\"><div class=\"sc-label\">" + result9.label + "</div><div class=\"sc-title\"></div><div class=\"sc-desc\"></div></div></div><div class=\"sc-bar\"></div>";
        element.querySelector(".sc-title").textContent = string2;
        element.querySelector(".sc-desc").textContent = string3;
      } else {
        element.className = "sc-ach sc-ach-toast sc-ach-" + string4;
        element.innerHTML = "<div class=\"sc-icon\">" + result10 + "</div><div class=\"sc-body\"><div class=\"sc-label\">" + result9.label + "</div><div class=\"sc-title\"></div><div class=\"sc-desc\"></div></div><div class=\"sc-bar\"></div>";
        element.querySelector(".sc-title").textContent = string2;
        element.querySelector(".sc-desc").textContent = string3;
      }
      const element2 = element.querySelector(".sc-bar");
      if (element2) {
        element2.style.animation = "sc-bar " + result9.dur + "ms linear forwards";
      }
      value13.appendChild(element);
      setTimeout(() => {
        element.classList.add("sc-ach-out");
        setTimeout(() => {
          const offsetHeight = element.offsetHeight;
          element.style.maxHeight = offsetHeight + "px";
          element.style.overflow = "hidden";
          element.offsetHeight;
          element.style.transition = "max-height 0.3s ease-out, margin-bottom 0.3s ease-out, padding-top 0.3s ease-out, padding-bottom 0.3s ease-out";
          element.style.maxHeight = "0";
          element.style.paddingTop = "0";
          element.style.paddingBottom = "0";
          element.style.marginBottom = "0";
          setTimeout(() => {
            element.remove();
            if (result9.pos === "c" && value13 && !value13.children.length) {
              value13.remove();
            }
          }, 300);
        }, 600);
      }, result9.dur);
    }
    async fedcm() {
      if (!window.IdentityCredential) {
        console.error("[ShangCloud] 当前浏览器不支持 FedCM API");
        return;
      }
      if (!wasmInitialized) {
        console.error("[ShangCloud] 请先初始化扩展");
        return;
      }
      this.controller = new AbortController();
      try {
        const fetch2 = await fetch(API_BASE_URL + "/api/info/me", {
          method: "POST",
          credentials: "include"
        });
        const json = await fetch2.json();
        if (!json.data) {
          console.log("[ShangCloud] 用户未登录，跳过 FedCM");
          return;
        }
        const result = await callWasmEngine("getSession", {});
        const value14 = await navigator.credentials.get({
          identity: {
            context: "signin",
            providers: [{
              configURL: API_BASE_URL + "/fedcm.json",
              clientId: result
            }],
            signal: this.controller.signal
          }
        });
        if (value14) {
          await callWasmEngine("decryptFedcmToken", {
            token: value14.token
          });
          console.log("[ShangCloud] FedCM负载处理成功");
          const loginStatusBool = await this.loginStatusBool();
          if (loginStatusBool) {
            if (navigator.login && navigator.login.setStatus) {
              navigator.login.setStatus("logged-in");
            }
          }
        }
      } catch (value15) {
        if (value15.name === "AbortError") {
          console.log("[ShangCloud] FedCM 请求被主动取消");
        } else {
          console.error("[ShangCloud] FedCM Error:", value15);
        }
      }
    }
    async loginStatusBool() {
      return await callWasmEngine("isLogined", {});
    }
    whenInitialized() {
      const value16 = wasmInitialized;
      if (value16 && !this._wasInitialized) {
        this._wasInitialized = true;
        return true;
      }
      if (!value16) {
        this._wasInitialized = false;
      }
      return false;
    }
    userUid() {
      return currentUserUid || "";
    }
    userNickname() {
      return currentUserNickname || "";
    }
    async isTokenValid() {
      return await callWasmEngine("verifyToken", {});
    }
    async delVar(args11) {
      const string5 = String(args11.KEY);
      return await callWasmEngine("deleteVar", {
        key: string5
      });
    }
    async getVar(args12) {
      const string6 = String(args12.KEY);
      return await callWasmEngine("getVar", {
        key: string6
      });
    }
    async writeVar(args13) {
      if (!window.SHANGCLOUD_APP_ID) {
        console.error("应用ID不能为空");
        this.showAchievement({
          TITLE: "提示",
          DESC: "请先填写应用ID",
          STYLE: "warning"
        });
        return;
      }
      const key2 = args13.KEY;
      const value17 = args13.VALUE;
      const result = await callWasmEngine("writeVar", {
        key: key2,
        value: value17
      });
      if (result != 0) {
        console.error(result);
      }
    }
    async setClientID(args14) {
      let client_id = args14.CLIENT_ID;
      window.SHANGCLOUD_APP_ID = client_id;
    }
    async tryLogin() {
      if (!window.SHANGCLOUD_APP_ID) {
        console.error("应用ID不能为空");
        this.showAchievement({
          TITLE: "提示",
          DESC: "请先填写应用ID",
          STYLE: "warning"
        });
        return;
      }
      return await callWasmEngine("windowLogin");
    }
    async refreshToken() {
      return await callWasmEngine("refreshToken");
    }
    async newRoom() {
      try {
        if (!currentUserUid) {
          await this.getUserInfo();
        }
        const result = await callWasmEngine("newRoom", {
          uid: String(currentUserUid || ""),
          nickname: String(currentUserNickname || "")
        });
        if (result && typeof result === "string") {
          currentRoomId = result;
        }
        lastRequestSuccess = true;
        lastErrorMessage = "";
      } catch (value18) {
        lastRequestSuccess = false;
        lastErrorMessage = String(value18.message || value18);
      }
    }
    async joinRoom(args15) {
      try {
        if (!currentUserUid) {
          await this.getUserInfo();
        }
        const result = await callWasmEngine("joinRoom", {
          room_id: String(args15.ROOM_ID),
          uid: String(currentUserUid || ""),
          nickname: String(currentUserNickname || "")
        });
        if (result && typeof result === "string") {
          currentRoomId = result;
        }
        lastRequestSuccess = true;
        lastErrorMessage = "";
      } catch (value19) {
        lastRequestSuccess = false;
        lastErrorMessage = String(value19.message || value19);
      }
    }
    async leaveRoom() {
      try {
        await callWasmEngine("leaveRoom", {});
        spriteByUid.clear();
        hostedVarNames.clear();
        hostedVarValues = {};
        interpolatedVarNames.clear();
        window._mmoInterpVarList = [];
        varInterpolationTargets = {};
        interpolatedVarsByUid = {};
        if (interpolationFrameId) {
          cancelAnimationFrame(interpolationFrameId);
          interpolationFrameId = null;
        }
        currentRoomId = "";
        lastRequestSuccess = true;
        lastErrorMessage = "";
      } catch (value20) {
        lastRequestSuccess = false;
        lastErrorMessage = String(value20.message || value20);
      }
    }
    async reconnectMmo() {
      try {
        await callWasmEngine("reconnect", {});
        lastRequestSuccess = true;
        lastErrorMessage = "";
      } catch (value21) {
        lastRequestSuccess = false;
        lastErrorMessage = String(value21.message || value21);
      }
    }
    mmoLastSuccess() {
      return lastRequestSuccess;
    }
    mmoLastError() {
      return lastErrorMessage;
    }
    async setMultiLogin(args16) {
      const result12 = args16.ALLOW === "true";
      await callWasmEngine("setRoomConfig", {
        allow_multi_login: result12
      });
    }
    setProgressBar(args17) {
      const result13 = args17.STATUS === "true";
      progressVisible = result13;
    }
    async setRoomData(args18) {
      await callWasmEngine("setRoomData", {
        key: String(args18.KEY),
        value: String(args18.VALUE),
        type: String(args18.TYPE)
      });
    }
    async getRoomData(args19) {
      const result = await callWasmEngine("getRoomData", {
        key: String(args19.KEY)
      });
      if (result !== undefined && result !== null) {
        return result;
      } else {
        return "";
      }
    }
    async deleteRoomData(args20) {
      await callWasmEngine("deleteRoomData", {
        key: String(args20.KEY)
      });
    }
    async kickPlayer(args21) {
      await callWasmEngine("kickPlayer", {
        target_uid: String(args21.UID)
      });
    }
    mmoRoomId() {
      return currentRoomId;
    }
    mmoLatency() {
      return latencyMs;
    }
    async sendBroadcast(args22) {
      await callWasmEngine("sendMmoMessage", {
        uid: String(window._mmoMyUid || currentUserUid || ""),
        message: String(args22.MESSAGE),
        extra: String(args22.EXTRA)
      });
    }
    getMsgSenderUid(args23, arg23) {
      if (arg23.thread._mmoMsgCtx) {
        return arg23.thread._mmoMsgCtx.uid;
      } else {
        return "";
      }
    }
    getMsgContent(args24, arg24) {
      if (arg24.thread._mmoMsgCtx) {
        return arg24.thread._mmoMsgCtx.msg;
      } else {
        return "";
      }
    }
    getMsgExtra(args25, arg25) {
      if (arg25.thread._mmoMsgCtx) {
        return arg25.thread._mmoMsgCtx.extra;
      } else {
        return "";
      }
    }
    mmoRoomUserCount() {
      if (typeof window._mmoRoomCount === "number") {
        return window._mmoRoomCount;
      } else {
        return 0;
      }
    }
    async mmoQueryRoomUserCount(args26) {
      const trim2 = String(args26.ROOM_ID).trim();
      if (!trim2) {
        return 0;
      }
      const result = await callWasmEngine("queryRoomUserCount", {
        room_id: trim2
      });
      if (typeof result === "number") {
        return result;
      } else {
        return 0;
      }
    }
    mmoOnJoin() {
      return window._mmoConnected === true;
    }
    mmoOnDisconnect() {
      const result14 = window._mmoConnected === true;
      if (this._mmoWasConnected && !result14) {
        this._mmoWasConnected = false;
        return true;
      }
      if (result14) {
        this._mmoWasConnected = true;
      }
      return false;
    }
    mmoIsConnected() {
      return window._mmoConnected === true;
    }
    mmoMyUid() {
      return window._mmoMyUid || "";
    }
    getMemberList() {
      if (!Array.isArray(window._mmoMembers)) {
        return "[]";
      }
      return JSON.stringify(window._mmoMembers);
    }
    membersToList(args27, arg26) {
      const string7 = String(args27.LIST);
      const result15 = arg26.target.lookupVariableByNameAndType(string7, "list") || arg26.runtime.getTargetForStage().lookupVariableByNameAndType(string7, "list");
      if (!result15) {
        return;
      }
      if (!Array.isArray(window._mmoMembers)) {
        result15.value = [];
        return;
      }
      result15.value = window._mmoMembers.map(item7 => (item7.uid || "") + "|" + (item7.nickname || ""));
      result15._monitorUpToDate = false;
    }
    whenMemberJoined() {
      return true;
    }
    getJoinedMemberUid(args28, arg27) {
      if (arg27.thread._mmoJoinCtx) {
        return arg27.thread._mmoJoinCtx.uid;
      } else {
        return "";
      }
    }
    getJoinedMemberNickname(args29, arg28) {
      if (arg28.thread._mmoJoinCtx) {
        return arg28.thread._mmoJoinCtx.nickname;
      } else {
        return "";
      }
    }
    whenMemberLeft() {
      return true;
    }
    getLeftMemberUid(args30, arg29) {
      if (arg29.thread._mmoLeaveCtx) {
        return arg29.thread._mmoLeaveCtx.uid;
      } else {
        return "";
      }
    }
    hostSyncVar(args31, arg210) {
      const string8 = String(args31.VAR_NAME);
      hostedVarNames.add(string8);
      const result16 = this.runtime.vm ? this.runtime.vm.runtime : this.runtime;
      let value22 = undefined;
      if (result16 && result16.targets) {
        for (const value23 of result16.targets) {
          const lookupVariableByNameAndType = value23.lookupVariableByNameAndType(string8, "");
          if (lookupVariableByNameAndType) {
            hostedVarValues[string8] = String(lookupVariableByNameAndType.value);
            value22 = lookupVariableByNameAndType.value;
            break;
          }
        }
      }
      console.log("[MMO-SyncVar] 托管变量:", string8, "初始值:", value22, "已托管列表:", [...hostedVarNames]);
    }
    hostInterpSyncVar(args32, arg211) {
      const string9 = String(args32.VAR_NAME);
      hostedVarNames.add(string9);
      interpolatedVarNames.add(string9);
      window._mmoInterpVarList = [...interpolatedVarNames];
      const result17 = this.runtime.vm ? this.runtime.vm.runtime : this.runtime;
      let value24 = undefined;
      if (result17 && result17.targets) {
        for (const value25 of result17.targets) {
          const lookupVariableByNameAndType2 = value25.lookupVariableByNameAndType(string9, "");
          if (lookupVariableByNameAndType2) {
            hostedVarValues[string9] = String(lookupVariableByNameAndType2.value);
            value24 = lookupVariableByNameAndType2.value;
            break;
          }
        }
      }
      console.log("[MMO-SyncVar] 托管插帧变量:", string9, "初始值:", value24, "已托管列表:", [...hostedVarNames], "插帧列表:", [...interpolatedVarNames]);
    }
    unhostSyncVar(args33) {
      const string10 = String(args33.VAR_NAME);
      hostedVarNames.delete(string10);
      interpolatedVarNames.delete(string10);
      window._mmoInterpVarList = [...interpolatedVarNames];
      delete hostedVarValues[string10];
      console.log("[MMO-SyncVar] 取消托管:", string10);
    }
    getSyncVar(args34) {
      const string11 = String(args34.UID);
      const string12 = String(args34.VAR_NAME);
      if (varInterpolationTargets[string11] && varInterpolationTargets[string11][string12] !== undefined) {
        return varInterpolationTargets[string11][string12].current;
      }
      if (!window._mmoSyncVars || !window._mmoSyncVars[string11]) {
        return "";
      }
      if (window._mmoSyncVars[string11][string12] !== undefined) {
        return window._mmoSyncVars[string11][string12];
      } else {
        return "";
      }
    }
    cloneForUid(args35, arg212) {
      const string13 = String(args35.UID);
      const runtime = arg212.runtime;
      const sprite = arg212.target.sprite;
      const set = new Set((sprite.clones || []).map(item8 => item8.id));
      console.log("[MMO] cloneForUid 调用 uid:", string13, "sprite.clones数:", set.size);
      try {
        Scratch.vm.runtime.ext_scratch3_control._createClone("_myself_", arg212.target);
      } catch (value27) {
        console.warn("[MMO] _createClone 失败，使用备用克隆方案:", value27);
        const target2 = arg212.target;
        if (target2 && !target2.isStage) {
          const clone2 = target2.makeClone();
          if (clone2) {
            runtime.addTarget(clone2);
            clone2.goBehindOther(target2);
          }
        }
      }
      let value26 = null;
      if (sprite.clones) {
        value26 = sprite.clones.find(item9 => !set.has(item9.id));
      }
      if (value26) {
        value26._mmoUid = string13;
        value26._mmoPlayerClone = true;
        spriteByUid.set(string13, value26);
        console.log("[MMO] cloneForUid 绑定成功 uid:", string13, "clone.id:", value26.id);
      } else {
        console.warn("[MMO] cloneForUid 同步查找失败，延迟绑定 uid:", string13);
        setTimeout(() => {
          let value28 = null;
          if (sprite.clones) {
            value28 = sprite.clones.find(item10 => !set.has(item10.id));
          }
          if (value28) {
            value28._mmoUid = string13;
            value28._mmoPlayerClone = true;
            spriteByUid.set(string13, value28);
            console.log("[MMO] cloneForUid 延迟绑定成功 uid:", string13);
          } else {
            console.error("[MMO] cloneForUid 失败 uid:", string13, "clones数:", (sprite.clones || []).length);
          }
        }, 0);
      }
    }
    cloneAllMembers(args36, arg213) {
      if (!Array.isArray(window._mmoMembers)) {
        return;
      }
      const string14 = String(window._mmoMyUid || "");
      for (const value29 of window._mmoMembers) {
        const string15 = String(value29.uid || "");
        if (!string15 || string15 === string14) {
          continue;
        }
        if (spriteByUid.has(string15)) {
          continue;
        }
        this.cloneForUid({
          UID: string15
        }, arg213);
      }
    }
    whenPlayerStateChanged() {
      return true;
    }
    getCloneUid(args37, arg214) {
      return arg214.target._mmoUid || "";
    }
    isPlayerClone(args38, arg215) {
      return arg215.target._mmoPlayerClone === true;
    }
    whenMsgReceived() {
      return false;
    }
    setAutoDeleteOnLeave(args39) {
      autoDeleteClones = String(args39.ACTION) === "true";
    }
    async registerToLobby(args40) {
      try {
        await callWasmEngine("registerToLobby", {
          lobby_id: String(args40.LOBBY_ID)
        });
        lastRequestSuccess = true;
        lastErrorMessage = "";
      } catch (value30) {
        lastRequestSuccess = false;
        lastErrorMessage = String(value30.message || value30);
      }
    }
    async unregisterFromLobby(args41) {
      try {
        await callWasmEngine("unregisterFromLobby", {
          lobby_id: String(args41.LOBBY_ID)
        });
        lastRequestSuccess = true;
        lastErrorMessage = "";
      } catch (value31) {
        lastRequestSuccess = false;
        lastErrorMessage = String(value31.message || value31);
      }
    }
    async lobbyRooms(args42) {
      try {
        const options3 = {
          lobby_id: String(args42.LOBBY_ID),
          sort_order: String(args42.SORT_ORDER || "asc")
        };
        if (args42.SEARCH_TOGGLE === "on") {
          options3.search_value = String(args42.SEARCH_VALUE || "");
        }
        const result = await callWasmEngine("lobbyList", options3);
        lastRequestSuccess = true;
        lastErrorMessage = "";
        return result || "{}";
      } catch (value32) {
        lastRequestSuccess = false;
        lastErrorMessage = String(value32.message || value32);
        return "{}";
      }
    }
    async allLobbies() {
      try {
        const result = await callWasmEngine("lobbyAll", {});
        lastRequestSuccess = true;
        lastErrorMessage = "";
        return result || "[]";
      } catch (value33) {
        lastRequestSuccess = false;
        lastErrorMessage = String(value33.message || value33);
        return "[]";
      }
    }
    async getUserInfo() {
      try {
        const fetch3 = await fetch(API_BASE_URL + "/api/info/me", {
          method: "POST",
          credentials: "include"
        });
        const json2 = await fetch3.json();
        if (!json2.data) {
          return;
        }
        currentUserUid = json2.data.uid;
        currentUserNickname = json2.data.nickname;
      } catch (value34) {
        lastErrorMessage = String(value34 && value34.message ? value34.message : value34);
      }
    }
    getWorkId() {
      return platformAdapter.getWorkID();
    }
    constructor(value35) {
      this.runtime = value35;
      const result18 = value35.vm ? value35.vm.runtime : value35;
      if (typeof BlocklyExtensionInjector !== "undefined") {
        new BlocklyExtensionInjector(this).start();
      }
      console.log("[MMO] vmRuntime:", result18, "startHats:", typeof result18?.startHats);
      setInterval(() => {
        if (typeof window._mmoLatency === "number") {
          latencyMs = window._mmoLatency;
        }
        if (hostedVarNames.size > 0 && window._mmoConnected === true) {
          const options4 = {};
          let flag = false;
          for (const value36 of hostedVarNames) {
            let value37 = null;
            if (result18 && result18.targets) {
              for (const value38 of result18.targets) {
                value37 = value38.lookupVariableByNameAndType(value36, "");
                if (value37) {
                  break;
                }
              }
            }
            if (!value37) {
              continue;
            }
            const string16 = String(value37.value);
            if (hostedVarValues[value36] !== string16) {
              hostedVarValues[value36] = string16;
              options4[value36] = string16;
              flag = true;
            }
          }
          if (flag) {
            console.log("[MMO-SyncVar] 检测到变化，压入发送队列:", JSON.stringify(options4));
            if (!Array.isArray(window._mmoSyncVarQueue)) {
              window._mmoSyncVarQueue = [];
            }
            window._mmoSyncVarQueue.push(options4);
          }
        }
        if (!Array.isArray(window._mmoEvents) || window._mmoEvents.length === 0) {
          return;
        }
        while (window._mmoEvents.length > 0) {
          const shift = window._mmoEvents.shift();
          if (shift.startsWith("__")) {
            continue;
          }
          try {
            const data2 = JSON.parse(shift);
            console.log("[MMO-Recv] 收到事件:", data2.type, "原始数据:", shift.length > 500 ? shift.substring(0, 500) + "..." : shift);
            if (data2.type === "__join__") {
              const options5 = {
                uid: String(data2.uid || ""),
                nickname: String(data2.nickname || "")
              };
              console.log("[MMO-Recv] 成员加入:", options5.uid, options5.nickname);
              if (!Array.isArray(window._mmoMembers)) {
                window._mmoMembers = [];
              }
              if (!window._mmoMembers.find(item11 => item11.uid === options5.uid)) {
                window._mmoMembers.push(options5);
              }
              const array = [];
              if (result18.targets) {
                for (const value39 of result18.targets) {
                  if (!value39.isOriginal) {
                    continue;
                  }
                  const startHats = result18.startHats("shangcloud_whenMemberJoined", null, value39);
                  if (startHats) {
                    array.push(...startHats);
                  }
                }
              }
              for (const value40 of array) {
                value40._mmoJoinCtx = options5;
              }
              if (hostedVarNames.size > 0) {
                const assign = Object.assign({}, hostedVarValues);
                if (Object.keys(assign).length > 0) {
                  console.log("[MMO-SyncVar] 新成员加入，发送快照:", JSON.stringify(assign));
                  if (!Array.isArray(window._mmoSyncVarQueue)) {
                    window._mmoSyncVarQueue = [];
                  }
                  window._mmoSyncVarQueue.push(assign);
                }
              }
            } else if (data2.type === "__leave__") {
              console.log("[MMO-Recv] 成员离开:", data2.uid);
              if (Array.isArray(window._mmoMembers)) {
                window._mmoMembers = window._mmoMembers.filter(item12 => item12.uid !== data2.uid);
              }
              if (autoDeleteClones) {
                const string17 = String(data2.uid || "");
                let value41 = spriteByUid.get(string17);
                if (value41) {
                  const result19 = value41.sprite ? value41.sprite.clones : null;
                  if (result19 && !result19.includes(value41)) {
                    value41 = result19.find(item13 => item13._mmoUid === string17) || null;
                  }
                }
                if (!value41 && result18.targets) {
                  value41 = result18.targets.find(item14 => item14._mmoUid === string17 && !item14.isOriginal) || null;
                  console.log("[MMO-AutoDel] 兜底搜索 uid:", string17, "结果:", !!value41);
                }
                spriteByUid.delete(string17);
                if (value41) {
                  result18.stopForTarget(value41);
                  if (typeof value41.dispose === "function") {
                    value41.dispose();
                  }
                  result18.disposeTarget(value41);
                  console.log("[MMO-AutoDel] 已删除克隆体 uid:", string17);
                } else {
                  console.warn("[MMO-AutoDel] 未找到 uid:", string17, "对应的克隆体，map大小:", spriteByUid.size);
                }
              } else {
                const options6 = {
                  uid: String(data2.uid || "")
                };
                const result20 = result18.startHats("shangcloud_whenMemberLeft") || [];
                for (const value42 of result20) {
                  value42._mmoLeaveCtx = options6;
                }
              }
              if (window._mmoSyncVars) {
                delete window._mmoSyncVars[String(data2.uid || "")];
              }
              delete varInterpolationTargets[String(data2.uid || "")];
              delete interpolatedVarsByUid[String(data2.uid || "")];
            } else if (data2.type === "__sync_var__") {
              const string18 = String(data2.uid || "");
              console.log("[MMO-SyncVar] 收到同步变量 uid:", string18, "vars:", JSON.stringify(data2.vars));
              if (!window._mmoSyncVars) {
                window._mmoSyncVars = {};
              }
              if (!window._mmoSyncVars[string18]) {
                window._mmoSyncVars[string18] = {};
              }
              const set2 = new Set(Array.isArray(data2.interp) ? data2.interp : []);
              interpolatedVarsByUid[string18] = set2;
              if (data2.vars) {
                for (const [value44, value45] of Object.entries(data2.vars)) {
                  window._mmoSyncVars[string18][value44] = value45;
                }
                console.log("[MMO-SyncVar] 已存储，当前 _mmoSyncVars:", JSON.stringify(window._mmoSyncVars));
                let value43 = spriteByUid.get(string18);
                if (value43) {
                  const result21 = value43.sprite ? value43.sprite.clones : null;
                  if (result21 && !result21.includes(value43)) {
                    value43 = result21.find(item15 => item15._mmoUid === string18) || null;
                    if (value43) {
                      spriteByUid.set(string18, value43);
                    } else {
                      spriteByUid.delete(string18);
                    }
                  }
                  if (value43) {
                    console.log("[MMO-SyncVar] 自动回写到克隆体 _mmoUid:", value43._mmoUid, "变量列表:", Object.keys(value43.variables).map(item16 => value43.variables[item16].name));
                    if (!varInterpolationTargets[string18]) {
                      varInterpolationTargets[string18] = {};
                    }
                    for (const [value46, value47] of Object.entries(data2.vars)) {
                      const exists = set2.has(value46);
                      if (exists) {
                        const floatValue = parseFloat(value47);
                        if (isNaN(floatValue)) {
                          setVariableValue(value43, value46, value47);
                        } else if (!varInterpolationTargets[string18][value46]) {
                          varInterpolationTargets[string18][value46] = {
                            current: floatValue,
                            target: floatValue
                          };
                          setVariableValue(value43, value46, floatValue);
                        } else if (Math.abs(floatValue - varInterpolationTargets[string18][value46].current) >= interpolationSnapThreshold) {
                          varInterpolationTargets[string18][value46].current = floatValue;
                          varInterpolationTargets[string18][value46].target = floatValue;
                          setVariableValue(value43, value46, floatValue);
                        } else {
                          varInterpolationTargets[string18][value46].target = floatValue;
                        }
                      } else {
                        const number2 = Number(value47);
                        const result22 = value47 !== "" && !isNaN(number2) && isFinite(number2) ? number2 : value47;
                        if (!setVariableValue(value43, value46, result22)) {
                          console.warn("[MMO-SyncVar] 回写失败: 克隆体上未找到变量", value46);
                        }
                      }
                    }
                    if (set2.size > 0) {
                      startInterpolationLoop();
                    }
                    result18.startHats("shangcloud_whenPlayerStateChanged", null, value43);
                  }
                } else {
                  console.log("[MMO-SyncVar] 未找到 uid:", string18, "对应的克隆体 (cloneForUid 未调用或克隆体不存在)");
                }
              }
            } else if (data2.type === "__who__") {
              callWasmEngine("sendJoinAnnouncement", {
                uid: String(window._mmoMyUid || currentUserUid || ""),
                nickname: String(currentUserNickname || "")
              }).catch(() => {});
              if (hostedVarNames.size > 0) {
                const assign2 = Object.assign({}, hostedVarValues);
                if (Object.keys(assign2).length > 0) {
                  if (!Array.isArray(window._mmoSyncVarQueue)) {
                    window._mmoSyncVarQueue = [];
                  }
                  window._mmoSyncVarQueue.push(assign2);
                }
              }
            } else {
              const options7 = {
                uid: String(data2.uid || ""),
                msg: String(data2.message || ""),
                extra: String(data2.extra || "")
              };
              const result23 = result18.startHats("shangcloud_whenMsgReceived") || [];
              console.log("[MMO] 收到广播消息: ", data2.msg, ", 启动的线程: ", result23);
              for (const value48 of result23) {
                value48._mmoMsgCtx = options7;
              }
            }
          } catch (value49) {
            console.error("[MMO] 处理事件失败:", value49);
          }
        }
      }, 50);
    }
  }
  extensionInstance = new ShangCloudExtension(Scratch);
  Scratch.extensions.register(extensionInstance);
})(Scratch);