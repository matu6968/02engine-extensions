(function (Scratch) {
  'use strict';

  class ProjectLockingExtension {
    getInfo() {
      const info = {
        id: "projectLockingv2",
        name: "作品锁",
        color1: "#4B0000",
        color2: "#4B0000",
        blockIconURI: "",
        menuIconURI: "",
        blocks: [{
          opcode: "setProjectPassword",
          blockType: Scratch.BlockType.COMMAND,
          text: "设置作品密码为 [PASSWORD] 使用密钥 [KEY]",
          arguments: {
            PASSWORD: {
              type: Scratch.ArgumentType.STRING,
              defaultValue: "123456"
            },
            KEY: {
              type: Scratch.ArgumentType.STRING,
              defaultValue: "mySecretKey"
            }
          }
        }, {
          opcode: "getCurrentPassword",
          blockType: Scratch.BlockType.REPORTER,
          text: "当前作品密码"
        }, {
          opcode: "encryptProjectPassword",
          blockType: Scratch.BlockType.REPORTER,
          text: "使用密钥 [KEY] 对 [TEXT] 进行加密",
          arguments: {
            KEY: {
              type: Scratch.ArgumentType.STRING,
              defaultValue: "mySecretKey"
            },
            TEXT: {
              type: Scratch.ArgumentType.STRING,
              defaultValue: "Hello World"
            }
          }
        }, "---", {
          opcode: "setLockTitle",
          blockType: Scratch.BlockType.COMMAND,
          text: "设置锁屏标题为 [TITLE]",
          arguments: {
            TITLE: {
              type: Scratch.ArgumentType.STRING,
              defaultValue: "请输入作品密码"
            }
          }
        }, {
          opcode: "setPasswordHint",
          blockType: Scratch.BlockType.COMMAND,
          text: "设置密码提示为 [HINT]",
          arguments: {
            HINT: {
              type: Scratch.ArgumentType.STRING,
              defaultValue: "请输入6位数字密码"
            }
          }
        }, {
          opcode: "setWelcomeText",
          blockType: Scratch.BlockType.COMMAND,
          text: "设置欢迎文本为 [TEXT]",
          arguments: {
            TEXT: {
              type: Scratch.ArgumentType.STRING,
              defaultValue: "欢迎使用本作品"
            }
          }
        }, {
          opcode: "setRedirectLink",
          blockType: Scratch.BlockType.COMMAND,
          text: "设置跳转链接 [URL] 显示文本 [TEXT]",
          arguments: {
            URL: {
              type: Scratch.ArgumentType.STRING,
              defaultValue: "https://example.com"
            },
            TEXT: {
              type: Scratch.ArgumentType.STRING,
              defaultValue: "访问我们的网站"
            }
          }
        }, {
          opcode: "setCustomStyle",
          blockType: Scratch.BlockType.COMMAND,
          text: "设置主题颜色 [COLOR] 背景图 [BG_URL]",
          arguments: {
            COLOR: {
              type: Scratch.ArgumentType.COLOR,
              defaultValue: "#0078D7"
            },
            BG_URL: {
              type: Scratch.ArgumentType.STRING,
              defaultValue: ""
            }
          }
        }, "---", {
          opcode: "enablePasswordProtection",
          blockType: Scratch.BlockType.COMMAND,
          text: "启用作品密码保护"
        }, {
          opcode: "disablePasswordProtection",
          blockType: Scratch.BlockType.COMMAND,
          text: "关闭作品密码保护"
        }, {
          opcode: "enableForPackaged",
          blockType: Scratch.BlockType.COMMAND,
          text: "设置打包作品也显示密码"
        }, {
          opcode: "disableForPackaged",
          blockType: Scratch.BlockType.COMMAND,
          text: "设置打包作品不显示密码"
        }, {
          opcode: "isPackagedProject",
          blockType: Scratch.BlockType.BOOLEAN,
          text: "当前是否为打包作品？"
        }, {
          opcode: "showPasswordScreen",
          blockType: Scratch.BlockType.COMMAND,
          text: "立即显示密码锁屏"
        }, {
          opcode: "hidePasswordScreen",
          blockType: Scratch.BlockType.COMMAND,
          text: "隐藏密码锁屏"
        }, "---", {
          opcode: "getLockTitle",
          blockType: Scratch.BlockType.REPORTER,
          text: "当前锁屏标题"
        }, {
          opcode: "getPasswordHint",
          blockType: Scratch.BlockType.REPORTER,
          text: "当前密码提示"
        }, {
          opcode: "isPasswordProtected",
          blockType: Scratch.BlockType.BOOLEAN,
          text: "作品是否受密码保护？"
        }]
      };
      return info;
    }
    constructor() {
      this.passwordEnabled = false;
      this.encryptedPayloadShards = [];
      this.encryptionKeyRaw = "";
      this.lockTitle = "请输入作品密码";
      this.passwordHint = "请输入密码";
      this.welcomeText = "";
      this.redirectUrl = "";
      this.redirectText = "";
      this.themeColor = "#0078D7";
      this.backgroundImage = "";
      this.forceShowInPackaged = false;
      this.iframeOverlay = null;
      this.observer = null;
      this.devtoolsTimer = null;
      this.VAR_SLOTS = ["_d1", "_d2", "_d3", "_d4", "_d5", "_d6"];
      try {
        Scratch.vm.runtime.on("PROJECT_LOADED", () => this.handleProjectLoad());
      } catch (error) {}
      setTimeout(() => this.handleProjectLoad(), 0);
    }
    async deriveKeyFromPassword(password, salt, iterations = 150000) {
      const encoder = new TextEncoder();
      const baseKey = await crypto.subtle.importKey("raw", encoder.encode(password), {
        name: "PBKDF2"
      }, false, ["deriveKey"]);
      const deriveParams = {
        name: "PBKDF2",
        salt: salt,
        iterations: iterations,
        hash: "SHA-256"
      };
      const derivedKey = await crypto.subtle.deriveKey(deriveParams, baseKey, {
        name: "AES-GCM",
        length: 256
      }, true, ["encrypt", "decrypt"]);
      return derivedKey;
    }
    ab2b64(buffer) {
      return btoa(String.fromCharCode.apply(null, new Uint8Array(buffer)));
    }
    b642ab(base64) {
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      return bytes.buffer;
    }
    randBytes(byteLength = 16) {
      const bytes = new Uint8Array(byteLength);
      crypto.getRandomValues(bytes);
      return bytes.buffer;
    }
    async encryptPayloadJSON(data, key) {
      const encoder = new TextEncoder();
      const salt = this.randBytes(16);
      const iv = this.randBytes(12);
      const iterations = 150000;
      const key2 = await this.deriveKeyFromPassword(key, salt, iterations);
      const encodedData = encoder.encode(JSON.stringify(data));
      const algorithm = {
        name: "AES-GCM",
        iv: iv
      };
      const encrypted = await crypto.subtle.encrypt(algorithm, key2, encodedData);
      const ivBytes = new Uint8Array(iv);
      const encryptedBytes = new Uint8Array(encrypted);
      const payloadBytes = new Uint8Array(ivBytes.length + encryptedBytes.length);
      payloadBytes.set(ivBytes, 0);
      payloadBytes.set(encryptedBytes, ivBytes.length);
      const totalLength = payloadBytes.length;
      const shardCount = this.VAR_SLOTS.length;
      const count = shardCount;
      const shardSize = Math.ceil(totalLength / count);
      const shards = [];
      for (let i = 0; i < count; i++) {
        const start = i * shardSize;
        const end = Math.min(start + shardSize, totalLength);
        const chunk = payloadBytes.slice(start, end);
        const part = {
          idx: i,
          partB64: this.ab2b64(chunk.buffer)
        };
        const shardPayload = {
          p: part.partB64,
          k: this.ab2b64(salt),
          i: part.idx,
          r: Math.floor(Math.random() * 1000000000)
        };
        shards.push(btoa(unescape(encodeURIComponent(JSON.stringify(shardPayload)))));
      }
      const indicesSource = {
        length: count
      };
      const shuffledIndices = Array.from(indicesSource, (_, index) => index).sort(() => Math.random() - 0.5);
      const orderedShards = shuffledIndices.map(idx => shards[idx]);
      return {
        shards: orderedShards,
        meta: {
          shardCount: count,
          saltB64: this.ab2b64(salt),
          iterations: iterations
        }
      };
    }
    async decryptShardsFromVars(key) {
      try {
        const storedShards = [];
        for (let slot of this.VAR_SLOTS) {
          const value = this.getVariable(slot);
          if (value) {
            storedShards.push(String(value));
          }
        }
        if (storedShards.length === 0) {
          return null;
        }
        const parsedShards = [];
        for (let slotValue of storedShards) {
          try {
            const decoded = decodeURIComponent(escape(atob(slotValue)));
            const parsed = JSON.parse(decoded);
            parsedShards.push(parsed);
          } catch (error) {}
        }
        if (parsedShards.length === 0) {
          return null;
        }
        parsedShards.sort((a, b) => a.i - b.i);
        const shardBuffers = parsedShards.map(shard => this.b642ab(shard.p));
        let totalLength = 0;
        for (let part of shardBuffers) {
          totalLength += part.byteLength;
        }
        const payloadBytes = new Uint8Array(totalLength);
        let offset = 0;
        for (let part of shardBuffers) {
          payloadBytes.set(new Uint8Array(part), offset);
          offset += part.byteLength;
        }
        const iv = payloadBytes.slice(0, 12).buffer;
        const ciphertext = payloadBytes.slice(12).buffer;
        const salt = this.b642ab(parsedShards[0].k);
        const key = await this.deriveKeyFromPassword(key, salt, parsedShards[0].iterations || 150000);
        const algorithm = {
          name: "AES-GCM",
          iv: iv
        };
        const decrypted = await crypto.subtle.decrypt(algorithm, key, ciphertext);
        const decoded = new TextDecoder().decode(decrypted);
        return JSON.parse(decoded);
      } catch (error) {
        return null;
      }
    }
    setShardsToVars(shards) {
      for (let i = 0; i < this.VAR_SLOTS.length; i++) {
        const slot = this.VAR_SLOTS[i];
        const shardValue = shards[i] || "";
        this.setVariable(slot, shardValue);
      }
    }
    clearShardVars() {
      for (let slot of this.VAR_SLOTS) {
        this.setVariable(slot, "");
      }
    }
    async setProjectPassword(args) {
      const password = String(args.PASSWORD || "");
      const key = String(args.KEY || "");
      if (!password || !key) {
        return;
      }
      const payload = {
        pw: password,
        createdAt: Date.now(),
        metaNote: "projectLockingV2-enc"
      };
      try {
        const {
          shards: shards
        } = await this.encryptPayloadJSON(payload, key);
        this.setShardsToVars(shards);
        this.encryptionKeyRaw = key;
        this.passwordEnabled = true;
        console.log("[作品锁] 密码已设置（高级加密 + 分片存储）");
      } catch (error) {
        console.error("[作品锁] 加密保存失败", error);
      }
    }
    async getCurrentPassword() {
      if (!this.encryptionKeyRaw) {
        return "密码未设置或不可用（请在运行时设置密钥）";
      }
      const payload = await this.decryptShardsFromVars(this.encryptionKeyRaw);
      if (payload && payload.pw) {
        return payload.pw;
      }
      return "密码不可读取或密钥错误";
    }
    async encryptProjectPassword(args) {
      const text = String(args.TEXT || "");
      const key = String(args.KEY || "");
      if (!text || !key) {
        return "";
      }
      try {
        const payload = {
          t: text,
          ts: Date.now()
        };
        const {
          shards: shards
        } = await this.encryptPayloadJSON(payload, key);
        return shards.join("|");
      } catch (error) {
        return "";
      }
    }
    setLockTitle(args) {
      this.lockTitle = String(args.TITLE || "请输入作品密码");
    }
    setPasswordHint(args) {
      this.passwordHint = String(args.HINT || "请输入密码");
    }
    setWelcomeText(args) {
      this.welcomeText = String(args.TEXT || "");
    }
    setRedirectLink(args) {
      this.redirectUrl = String(args.URL || "");
      this.redirectText = String(args.TEXT || "");
    }
    setCustomStyle(args) {
      this.themeColor = String(args.COLOR || "#0078D7");
      this.backgroundImage = String(args.BG_URL || "");
    }
    enablePasswordProtection() {
      this.passwordEnabled = true;
    }
    disablePasswordProtection() {
      this.passwordEnabled = false;
      this.hidePasswordScreen();
    }
    enableForPackaged() {
      this.forceShowInPackaged = true;
    }
    disableForPackaged() {
      this.forceShowInPackaged = false;
    }
    isPackagedProject() {
      return typeof scaffolding !== "undefined";
    }
    async isPasswordProtected() {
      return !!this.passwordEnabled && (await this.decryptShardsFromVars(this.encryptionKeyRaw)) !== null;
    }
    showPasswordScreen() {
      if (this.isPackagedProject() && !this.forceShowInPackaged) {
        return;
      }
      if (this.passwordEnabled) {
        this.createIframePasswordScreen();
      }
    }
    hidePasswordScreen() {
      this.removeEventListeners();
      this.removeIframe();
    }
    setVariable(name, value) {
      try {
        const runtime = Scratch.vm.runtime;
        const stage = runtime.getTargetForStage();
        let variable = stage.lookupVariableByNameAndType(name, "");
        if (!variable) {
          runtime.createNewGlobalVariable(name, "");
          variable = stage.lookupVariableByNameAndType(name, "");
        }
        if (variable) {
          variable.value = value;
        }
      } catch (error) {}
    }
    getVariable(name) {
      try {
        const runtime = Scratch.vm.runtime;
        const variable = runtime.getTargetForStage().lookupVariableByNameAndType(name, "");
        if (variable) {
          return variable.value;
        } else {
          return null;
        }
      } catch (error) {
        return null;
      }
    }
    createIframePasswordScreen() {
      this.removeIframe();
      const iframe = document.createElement("iframe");
      iframe.src = "about:blank";
      Object.assign(iframe.style, {
        position: "fixed",
        top: "0",
        left: "0",
        width: "100%",
        height: "100%",
        zIndex: "2147483647",
        border: "none",
        background: "rgba(0,0,0,0.8)"
      });
      document.body.appendChild(iframe);
      this.iframeOverlay = iframe;
      const iframeDocument = iframe.contentDocument || iframe.contentWindow.document;
      iframeDocument.open();
      iframeDocument.write("\n        <!doctype html><html><head><meta charset=\"utf-8\"><style>\n          body{margin:0;display:flex;align-items:center;justify-content:center;height:100vh;background:transparent;font-family:Microsoft YaHei}\n          .box{background:#fff;padding:28px;border-radius:12px;width:420px;box-shadow:0 10px 30px rgba(0,0,0,0.25);text-align:center}\n          h2{color:" + this.themeColor + ";margin:0 0 12px 0}\n          input{width:100%;padding:10px;border-radius:8px;border:1px solid #ddd;font-size:16px}\n          button{margin-top:12px;padding:10px 12px;border-radius:8px;border:none;background:" + this.themeColor + ";color:#fff;cursor:pointer;font-size:15px}\n        </style></head><body>\n          <div class=\"box\">\n            <h2>" + this.lockTitle + "</h2>\n            " + (this.welcomeText ? "<div style=\"color:#666;margin-bottom:8px\">" + this.welcomeText + "</div>" : "") + "\n            <input id=\"p\" type=\"password\" placeholder=\"" + this.passwordHint + "\" autofocus/>\n            <button id=\"b\">确认解锁</button>\n            " + (this.redirectUrl ? "<div style=\"margin-top:10px\"><a href=\"" + this.redirectUrl + "\" target=\"_blank\">" + (this.redirectText || this.redirectUrl) + "</a></div>" : "") + "\n          </div>\n          <script>\n            const btn=document.getElementById('b'), ip=document.getElementById('p');\n            btn.onclick=()=>{ parent.postMessage({type:'VERIFY_PASSWORD', p: ip.value}, '*'); };\n            ip.addEventListener('keypress', e=>{ if(e.key==='Enter') btn.click(); });\n            window.addEventListener('message', (ev)=>{ if(!ev.data) return; if(ev.data.type==='PASSWORD_SUCCESS'){ document.body.innerHTML='<div style=\"font-size:20px;color:#28a745\">✓ 验证成功，正在解锁...</div>'; } else if(ev.data.type==='PASSWORD_ERROR'){ ip.value=''; ip.style.borderColor='#ff4757'; ip.classList.add('shake'); setTimeout(()=>ip.style.borderColor='',300); } });\n          </script>\n        </body></html>\n      ");
      iframeDocument.close();
      this.iframeListener = event => {
        if (!event.data) {
          return;
        }
        if (event.data.type === "VERIFY_PASSWORD") {
          this.verifyIframePwd(event.data.p);
        }
      };
      window.addEventListener("message", this.iframeListener);
      this.preventEscapeAndTamper();
      this.startDevtoolsGuard();
    }
    async verifyIframePwd(password) {
      try {
        let verified = false;
        if (this.encryptionKeyRaw) {
          const payload = await this.decryptShardsFromVars(this.encryptionKeyRaw);
          if (payload && payload.pw === password) {
            verified = true;
          }
        }
        if (!verified) {
          const payload = await this.decryptShardsFromVars(password);
          if (payload && payload.pw === password) {
            verified = true;
            this.encryptionKeyRaw = password;
          }
        }
        if (verified) {
          if (this.iframeOverlay && this.iframeOverlay.contentWindow) {
            this.iframeOverlay.contentWindow.postMessage({
              type: "PASSWORD_SUCCESS"
            }, "*");
          }
          setTimeout(() => {
            this.removeEventListeners();
            this.removeIframe();
          }, 800);
        } else if (this.iframeOverlay && this.iframeOverlay.contentWindow) {
          this.iframeOverlay.contentWindow.postMessage({
            type: "PASSWORD_ERROR"
          }, "*");
        }
      } catch (error) {
        if (this.iframeOverlay && this.iframeOverlay.contentWindow) {
          this.iframeOverlay.contentWindow.postMessage({
            type: "PASSWORD_ERROR"
          }, "*");
        }
      }
    }
    removeIframe() {
      if (this.iframeOverlay) {
        try {
          this.iframeOverlay.remove();
        } catch (error) {}
        this.iframeOverlay = null;
      }
      if (this.iframeListener) {
        window.removeEventListener("message", this.iframeListener);
        this.iframeListener = null;
      }
      if (this.observer) {
        this.observer.disconnect();
        this.observer = null;
      }
      if (this.devtoolsTimer) {
        clearInterval(this.devtoolsTimer);
        this.devtoolsTimer = null;
      }
    }
    preventEscapeAndTamper() {
      this.kd = event => {
        if (event.key === "F12" || event.ctrlKey && event.shiftKey && (event.key === "I" || event.key === "J" || event.key === "C") || event.ctrlKey && event.key === "u") {
          event.preventDefault();
          event.stopPropagation();
        }
      };
      this.ctx = event => {
        event.preventDefault();
      };
      this.sel = event => {
        event.preventDefault();
      };
      document.addEventListener("keydown", this.kd, true);
      document.addEventListener("contextmenu", this.ctx, true);
      document.addEventListener("selectstart", this.sel, true);
      this.observer = new MutationObserver(mutations => {
        for (const mutation of mutations) {
          const removedNodes = Array.from(mutation.removedNodes || []);
          if (this.iframeOverlay && removedNodes.includes(this.iframeOverlay)) {
            this.triggerSelfDestruct("检测到尝试移除锁屏，作品已自毁锁定");
            return;
          }
          if (mutation.type === "attributes" && this.iframeOverlay && mutation.target === this.iframeOverlay) {
            const computedStyle = window.getComputedStyle(this.iframeOverlay);
            if (this.iframeOverlay.hidden || computedStyle.display === "none" || computedStyle.visibility === "hidden" || parseFloat(computedStyle.opacity || "1") === 0) {
              this.triggerSelfDestruct("检测到尝试隐藏锁屏，作品已自毁锁定");
              return;
            }
          }
        }
      });
      try {
        this.observer.observe(document.body, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ["style", "class", "hidden"]
        });
      } catch (error) {}
    }
    removeEventListeners() {
      try {
        document.removeEventListener("keydown", this.kd, true);
        document.removeEventListener("contextmenu", this.ctx, true);
        document.removeEventListener("selectstart", this.sel, true);
      } catch (error) {}
      if (this.observer) {
        try {
          this.observer.disconnect();
        } catch (error) {}
        this.observer = null;
      }
    }
    async isDevtoolsOpen() {
      try {
        const threshold = 160;
        if (window.outerWidth - window.innerWidth > threshold || window.outerHeight - window.innerHeight > threshold) {
          return true;
        }
        let devtoolsOpened = false;
        const devtools = {
          toString: function () {
            devtoolsOpened = true;
            return "";
          }
        };
        const devtoolsObject = devtools;
        console.log("%c", devtoolsObject);
        return devtoolsOpened;
      } catch (error) {
        return false;
      }
    }
    startDevtoolsGuard() {
      if (this.devtoolsTimer) {
        clearInterval(this.devtoolsTimer);
      }
      this.devtoolsTimer = setInterval(async () => {
        if (await this.isDevtoolsOpen()) {
          this.triggerSelfDestruct("检测到开发者工具，作品已自毁锁定");
        }
      }, 800);
    }
    async triggerSelfDestruct(reason) {
      try {
        console.warn("[作品锁] triggerSelfDestruct:", reason);
        this.clearShardVars();
        this.passwordEnabled = false;
        this.encryptedPayloadShards = [];
        this.encryptionKeyRaw = "";
        this.spawnStageWarning();
        this.showPermanentLockScreen(reason);
        try {
          console.log("=== CRACK LOG START ===");
          console.log("attempt_id:", Math.floor(Math.random() * 1000000000));
          console.log("trace:", "0xDEADBEEF", "0xBADF00D", "0xFEEDFACE");
          console.log("=== CRACK LOG END ===");
          const originalTitle = document.title;
          document.title = "破解失败 - 作品已锁";
          setTimeout(() => {
            document.title = originalTitle;
          }, 3000);
        } catch (error) {}
      } catch (error) {
        console.error("[作品锁] 自毁过程出现异常", error);
      }
    }
    spawnStageWarning() {
      try {
        const container = document.createElement("div");
        container.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:21474836460;";
        document.body.appendChild(container);
        const colors = ["#ff4757", "#ffa502", "#ff6b6b", "#70a1ff", "#2ed573"];
        const warningText = "666 恭喜你破解失败，作品已锁";
        for (let i = 0; i < 60; i++) {
          const textElement = document.createElement("div");
          textElement.textContent = warningText;
          textElement.style.cssText = "\n            position:absolute;\n            left:" + (Math.random() * 80 + 10) + "%;\n            top:" + (Math.random() * 80 + 10) + "%;\n            transform:translate(-50%,-50%) rotate(" + (Math.random() - 0.5) * 60 + "deg);\n            font-size:" + Math.floor(Math.random() * 28 + 16) + "px;\n            font-weight:800;\n            color:" + colors[Math.floor(Math.random() * colors.length)] + ";\n            text-shadow:0 2px 6px rgba(0,0,0,0.3);\n            opacity:0;\n            pointer-events:none;\n            transition:opacity 0.25s ease;\n          ";
          container.appendChild(textElement);
          (function (element) {
            setTimeout(() => {
              element.style.opacity = "1";
            }, Math.random() * 400);
            setInterval(() => {
              element.style.opacity = element.style.opacity === "1" ? "0.15" : "1";
            }, 600 + Math.random() * 800);
          })(textElement);
        }
        setTimeout(() => {
          try {
            container.remove();
          } catch (error) {}
        }, 25000);
      } catch (error) {}
    }
    showPermanentLockScreen(reason) {
      this.removeIframe();
      const iframe = document.createElement("iframe");
      iframe.src = "about:blank";
      Object.assign(iframe.style, {
        position: "fixed",
        top: 0,
        left: 0,
        width: "100%",
        height: "100%",
        zIndex: 21474836470,
        border: "none",
        background: "rgba(0,0,0,0.95)"
      });
      document.body.appendChild(iframe);
      this.iframeOverlay = iframe;
      const iframeDocument = iframe.contentDocument || iframe.contentWindow.document;
      iframeDocument.open();
      iframeDocument.write("\n        <!doctype html><html><head><meta charset=\"utf-8\"><style>\n        body{margin:0;display:flex;align-items:center;justify-content:center;height:100vh;background:#111;color:#fff;font-family:Microsoft YaHei}\n        .box{background:#fff;color:#111;padding:28px;border-radius:12px;width:520px;text-align:center}\n        h2{color:#ff4757;margin:0 0 10px 0}\n        p{color:#333}\n        </style></head><body>\n        <div class=\"box\"><h2>作品已锁定</h2><p>" + (reason || "作品数据异常，已锁定") + "</p><p style=\"margin-top:12px;color:#e67e22\">⚠️ 请勿篡改作品数据，请联系作者获取帮助</p></div>\n        <script>\n          document.addEventListener('keydown', e=>{ e.preventDefault(); e.stopPropagation(); return false; });\n          document.addEventListener('contextmenu', e=>{ e.preventDefault(); return false; });\n        </script>\n        </body></html>\n      ");
      iframeDocument.close();
      this.preventAll();
    }
    preventAll() {
      this.blockAll = event => {
        event.preventDefault();
        event.stopPropagation();
        return false;
      };
      document.addEventListener("keydown", this.blockAll, true);
      document.addEventListener("keyup", this.blockAll, true);
      document.addEventListener("keypress", this.blockAll, true);
      document.addEventListener("mousedown", this.blockAll, true);
      document.addEventListener("mouseup", this.blockAll, true);
      document.addEventListener("click", this.blockAll, true);
      document.addEventListener("contextmenu", this.blockAll, true);
      window.addEventListener("beforeunload", event => {
        event.preventDefault();
        event.returnValue = "作品已锁定";
        return "作品已锁定";
      });
    }
    async handleProjectLoad() {
      let hasShards = false;
      for (let slot of this.VAR_SLOTS) {
        if (this.getVariable(slot)) {
          hasShards = true;
          break;
        }
      }
      if (!hasShards) {
        return;
      }
      try {
        if (this.encryptionKeyRaw) {
          const payload = await this.decryptShardsFromVars(this.encryptionKeyRaw);
          if (payload && payload.pw) {
            this.passwordEnabled = true;
            console.log("[作品锁] 发现加密数据（会话密钥有效）");
            this.createIframePasswordScreen();
            return;
          }
        }
        this.passwordEnabled = true;
        this.createIframePasswordScreen();
      } catch (error) {
        this.triggerSelfDestruct("系统错误，作品已自毁锁定");
      }
    }
  }
  Scratch.extensions.register(new ProjectLockingExtension());
})(Scratch);
