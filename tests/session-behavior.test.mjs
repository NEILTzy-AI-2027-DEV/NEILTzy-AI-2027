import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

test("dashboard preserves local tokens on retryable session network failure", async () => {
  const src = readFileSync("public/dashboard.js", "utf8");
  const match = src.match(/async function requestVerifiedSession\(\)[\s\S]*?\n\}/);
  assert.ok(match, "requestVerifiedSession should exist");

  const storage = new Map([
    ["neiltzy_token", "tok_1"],
    ["auth_token", "tok_2"],
  ]);
  let calls = 0;

  const context = {
    AbortController,
    setTimeout,
    clearTimeout,
    localStorage: {
      getItem: (k) => storage.get(k) ?? null,
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: (k) => storage.delete(k),
    },
    fetch: async () => {
      calls += 1;
      throw new Error("Network temporarily unavailable");
    },
  };
  vm.createContext(context);
  vm.runInContext(
    `${match[0]}\nglobalThis.__runSessionCheck = () => requestVerifiedSession();`,
    context
  );

  await assert.rejects(() => context.__runSessionCheck());
  assert.equal(calls, 3);
  assert.equal(storage.get("neiltzy_token"), "tok_1");
  assert.equal(storage.get("auth_token"), "tok_2");
});

test("openLogoutModal returns false on Tinggal di dashboard and true on Keluar", async () => {
  const src = readFileSync("public/dashboard.js", "utf8");
  const match = src.match(/function openLogoutModal\(\)[\s\S]*?\n\}/);
  assert.ok(match, "openLogoutModal should exist");

  const runModal = async (clickChoice) => {
    const created = [];
    const makeEl = (tag) => {
      const listeners = {};
      const el = {
        tagName: tag.toUpperCase(),
        id: "",
        type: "",
        textContent: "",
        style: { cssText: "" },
        children: [],
        addEventListener(ev, fn) {
          listeners[ev] = fn;
        },
        append(...nodes) {
          this.children.push(...nodes);
        },
        appendChild(node) {
          this.children.push(node);
        },
        remove() {
          el.removed = true;
        },
        focus() {
          el.focused = true;
        },
        async click(targetOverride) {
          if (listeners.click) {
            await listeners.click({ target: targetOverride ?? el });
          }
        },
      };
      created.push(el);
      return el;
    };

    const context = {
      Promise,
      document: {
        getElementById: () => null,
        createElement: makeEl,
        body: { appendChild: () => {} },
      },
    };
    vm.createContext(context);
    vm.runInContext(`${match[0]}\nglobalThis.__open = () => openLogoutModal();`, context);

    const promise = context.__open();
    const stayBtn = created.find((e) => e.textContent === "Tinggal di dashboard");
    const exitBtn = created.find((e) => e.textContent === "Keluar");
    assert.ok(stayBtn && exitBtn, "both modal buttons must exist");

    if (clickChoice === "stay") {
      await stayBtn.click();
    } else {
      await exitBtn.click();
    }
    return promise;
  };

  assert.equal(await runModal("stay"), false);
  assert.equal(await runModal("exit"), true);
});

test("mobile viewport allows scrolling sidebar to logout button", () => {
  const css = readFileSync("public/dashboard.css", "utf8");
  assert.match(css, /\.nd-side/);
  assert.match(css, /overflow-y\s*:\s*auto/);
  assert.match(css, /100dvh/);

  const makeNode = (tag, rect) => ({
    tagName: tag,
    children: [],
    getBoundingClientRect() {
      return {
        top: rect.top - (typeof side !== "undefined" ? (side.scrollTop || 0) : 0),
        bottom: rect.bottom - (typeof side !== "undefined" ? (side.scrollTop || 0) : 0),
        height: rect.height,
      };
    },
  });

  const viewportHeight = 640; // Android viewport height
  const side = makeNode("ASIDE", { top: 0, bottom: viewportHeight, height: viewportHeight });
  side.scrollTop = 0;
  const navItem = makeNode("DIV", { top: 0, bottom: 900, height: 900 });
  const logoutBtn = makeNode("BUTTON", { top: 840, bottom: 890, height: 50 });
  side.children.push(navItem, logoutBtn);

  assert.ok(logoutBtn.getBoundingClientRect().bottom > viewportHeight);
  side.scrollTop = 260;
  const afterScroll = logoutBtn.getBoundingClientRect();
  assert.ok(afterScroll.top >= 0 && afterScroll.bottom <= viewportHeight);
});

test("dashboard preserves local tokens on retryable session network failure", async () => {
  const src = readFileSync("public/dashboard.js", "utf8");
  const match = src.match(/async function requestVerifiedSession\(\)[\s\S]*?\n\}/);
  assert.ok(match, "requestVerifiedSession should exist");

  const storage = new Map([
    ["neiltzy_token", "tok_1"],
    ["auth_token", "tok_2"],
  ]);
  let calls = 0;

  const context = {
    AbortController,
    setTimeout,
    clearTimeout,
    localStorage: {
      getItem: (k) => storage.get(k) ?? null,
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: (k) => storage.delete(k),
    },
    fetch: async () => {
      calls += 1;
      throw new Error("Network temporarily unavailable");
    },
  };
  vm.createContext(context);
  vm.runInContext(
    `${match[0]}\nglobalThis.__runSessionCheck = () => requestVerifiedSession();`,
    context
  );

  await assert.rejects(() => context.__runSessionCheck());
  assert.equal(calls, 3);
  assert.equal(storage.get("neiltzy_token"), "tok_1");
  assert.equal(storage.get("auth_token"), "tok_2");
});

test("openLogoutModal returns false on Tinggal di dashboard and true on Keluar", async () => {
  const src = readFileSync("public/dashboard.js", "utf8");
  const match = src.match(/function openLogoutModal\(\)[\s\S]*?\n\}/);
  assert.ok(match, "openLogoutModal should exist");

  const runModal = async (clickChoice) => {
    const created = [];
    const makeEl = (tag) => {
      const listeners = {};
      const el = {
        tagName: tag.toUpperCase(),
        id: "",
        type: "",
        textContent: "",
        style: { cssText: "" },
        children: [],
        addEventListener(ev, fn) {
          listeners[ev] = fn;
        },
        append(...nodes) {
          this.children.push(...nodes);
        },
        appendChild(node) {
          this.children.push(node);
        },
        remove() {
          el.removed = true;
        },
        focus() {
          el.focused = true;
        },
        async click(targetOverride) {
          if (listeners.click) {
            await listeners.click({ target: targetOverride ?? el });
          }
        },
      };
      created.push(el);
      return el;
    };

    const context = {
      Promise,
      document: {
        getElementById: () => null,
        createElement: makeEl,
        body: { appendChild: () => {} },
      },
    };
    vm.createContext(context);
    vm.runInContext(`${match[0]}\nglobalThis.__open = () => openLogoutModal();`, context);

    const promise = context.__open();
    const stayBtn = created.find((e) => e.textContent === "Tinggal di dashboard");
    const exitBtn = created.find((e) => e.textContent === "Keluar");
    assert.ok(stayBtn && exitBtn, "both modal buttons must exist");

    if (clickChoice === "stay") {
      await stayBtn.click();
    } else {
      await exitBtn.click();
    }
    return promise;
  };

  assert.equal(await runModal("stay"), false);
  assert.equal(await runModal("exit"), true);
});

test("mobile viewport allows scrolling sidebar to logout button", () => {
  const css = readFileSync("public/dashboard.css", "utf8");
  assert.match(css, /\.nd-side/);
  assert.match(css, /overflow-y\s*:\s*auto/);
  assert.match(css, /100dvh/);

  const makeNode = (tag, rect) => ({
    tagName: tag,
    children: [],
    getBoundingClientRect() {
      return {
        top: rect.top - (typeof side !== "undefined" ? (side.scrollTop || 0) : 0),
        bottom: rect.bottom - (typeof side !== "undefined" ? (side.scrollTop || 0) : 0),
        height: rect.height,
      };
    },
  });

  const viewportHeight = 640; // Android viewport height
  const side = makeNode("ASIDE", { top: 0, bottom: viewportHeight, height: viewportHeight });
  side.scrollTop = 0;
  const navItem = makeNode("DIV", { top: 0, bottom: 900, height: 900 });
  const logoutBtn = makeNode("BUTTON", { top: 840, bottom: 890, height: 50 });
  side.children.push(navItem, logoutBtn);

  assert.ok(logoutBtn.getBoundingClientRect().bottom > viewportHeight);
  side.scrollTop = 260;
  const afterScroll = logoutBtn.getBoundingClientRect();
  assert.ok(afterScroll.top >= 0 && afterScroll.bottom <= viewportHeight);
});
