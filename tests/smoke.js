"use strict";

const assert = require("node:assert/strict");
const path = require("node:path");

let clock = 0;
let frameCallback = null;
const windowListeners = new Map();

function createElement(overrides = {}) {
  const listeners = new Map();
  return {
    hidden: false,
    textContent: "",
    attributes: new Map(),
    addEventListener(type, callback) {
      listeners.set(type, callback);
    },
    setAttribute(name, value) {
      this.attributes.set(name, value);
    },
    click() {
      listeners.get("click")?.({ preventDefault() {} });
    },
    ...overrides,
  };
}

const gradient = { addColorStop() {} };
const context = new Proxy(
  {
    createLinearGradient() {
      return gradient;
    },
  },
  {
    get(target, property) {
      if (property in target) return target[property];
      return () => {};
    },
    set(target, property, value) {
      target[property] = value;
      return true;
    },
  },
);

const canvas = createElement({
  width: 960,
  height: 540,
  getContext() {
    return context;
  },
});

const elements = new Map([
  ["#game", canvas],
  ["#menu", createElement()],
  ["#menu-title", createElement()],
  ["#menu-copy", createElement()],
  ["#start-button", createElement()],
  ["#sound-button", createElement()],
  ["#pause-banner", createElement({ hidden: true })],
  ["#announcer", createElement()],
]);

class MockAudioContext {
  constructor() {
    this.currentTime = 0;
    this.state = "running";
    this.destination = {};
  }

  resume() {}

  createOscillator() {
    return {
      type: "sine",
      frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
      connect() {
        return this;
      },
      start() {},
      stop() {},
    };
  }

  createGain() {
    return {
      gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
      connect() {
        return this;
      },
    };
  }
}

global.document = {
  querySelector(selector) {
    const element = elements.get(selector);
    if (!element) throw new Error(`Missing test element: ${selector}`);
    return element;
  },
};

global.window = {
  AudioContext: MockAudioContext,
  addEventListener(type, callback) {
    if (!windowListeners.has(type)) windowListeners.set(type, []);
    windowListeners.get(type).push(callback);
  },
};

Object.defineProperty(global, "performance", {
  value: { now: () => clock },
  configurable: true,
});

global.requestAnimationFrame = (callback) => {
  frameCallback = callback;
  return 1;
};

function dispatch(type, code) {
  const event = { code, repeat: false, preventDefault() {} };
  for (const callback of windowListeners.get(type) || []) callback(event);
}

function tap(code) {
  dispatch("keydown", code);
  step(2);
  dispatch("keyup", code);
}

function hold(code, frames) {
  dispatch("keydown", code);
  step(frames);
  dispatch("keyup", code);
}

function step(frames = 1) {
  for (let index = 0; index < frames; index += 1) {
    assert.equal(typeof frameCallback, "function", "game should request an animation frame");
    const callback = frameCallback;
    frameCallback = null;
    clock += 1000 / 60;
    callback(clock);
  }
}

require(path.join(__dirname, "..", "game.js"));

const state = () => window.NekoFighter.getState();

assert.equal(state().gameState, "menu", "prototype should start at its menu");
assert.equal(elements.get("#menu").hidden, false, "start menu should be visible");

elements.get("#start-button").click();
assert.equal(state().gameState, "playing", "start button should begin a match");
assert.equal(elements.get("#menu").hidden, true, "menu should hide during play");
step(95);
assert.ok(state().roundIntro <= 0, "round intro should complete");

hold("KeyD", 72);
hold("ArrowLeft", 72);
const beforeScratch = state().players[1].health;
tap("KeyF");
step(24);
assert.ok(state().players[1].health < beforeScratch, "scratch should damage a nearby opponent");

tap("KeyR");
step(95);
hold("KeyD", 72);
hold("ArrowLeft", 72);
dispatch("keydown", "KeyL");
step(2);
const beforeGuard = state().players[1].health;
tap("KeyF");
step(24);
dispatch("keyup", "KeyL");
const guardedDamage = beforeGuard - state().players[1].health;
assert.ok(guardedDamage > 0 && guardedDamage < 9, "guard should reduce scratch damage");

tap("KeyR");
step(95);
const beforeYarn = state().players[1].health;
tap("KeyG");
assert.equal(state().projectileCount, 1, "special should create one yarn projectile");
step(80);
assert.ok(state().players[1].health < beforeYarn, "yarn projectile should cross the arena and deal damage");

tap("Escape");
assert.equal(state().paused, true, "Escape should pause the match");
const pausedTime = state().roundTime;
step(60);
assert.equal(state().roundTime, pausedTime, "timer should stop while paused");
tap("Escape");
assert.equal(state().paused, false, "Escape should resume the match");

tap("KeyR");
assert.equal(state().roundNumber, 1, "restart should reset the round number");
assert.deepEqual(
  state().players.map((player) => player.rounds),
  [0, 0],
  "restart should reset match score",
);

function winRoundWithScratches() {
  step(95);
  hold("KeyD", 108);
  let safety = 0;
  while (state().players[1].health > 0 && safety < 20) {
    hold("KeyD", 12);
    tap("KeyF");
    step(24);
    safety += 1;
  }
  assert.equal(state().players[1].health, 0, "repeated scratches should end the round");
  step(140);
}

winRoundWithScratches();
assert.equal(state().roundNumber, 2, "winning a round should advance to round two");
assert.equal(state().players[0].rounds, 1, "round winner should receive one point");
winRoundWithScratches();
assert.equal(state().gameState, "matchOver", "two round wins should end the match");
assert.equal(elements.get("#menu").hidden, false, "match result menu should be visible");
assert.match(elements.get("#menu-title").textContent, /Kowloon Claw/, "winner should be named in the result");

console.log("NekoFighter smoke test passed: menu, movement, combat, guard, projectile, pause, rounds, and match result.");
